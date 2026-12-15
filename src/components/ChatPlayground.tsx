import React, { useState, useRef, useEffect } from 'react';
import {
  ArrowRight,
  Copy,
  Check,
  ThumbsUp,
  ThumbsDown,
  PhoneCall,
  ShieldAlert,
  ChevronRight,
  RotateCcw,
  Volume2,
  VolumeX,
  Send,
  X,
  User,
  ZoomIn,
  ZoomOut,
  Info,
  Mic,
  MicOff,
  PhoneOff,
  Loader2,
  Captions,
} from 'lucide-react';
import { UmbrellaLogo } from './UmbrellaLogo';
import {
  stripMarkdown,
  getIndonesianGreetingForNow,
  getTimeZoneLabel,
} from '../services/chatEngine';
import {
  startSmartSpeechRecognition,
  startBargeInDetector,
  forceStopAllMicrophones,
  synthesizeSpeech,
  SmartSTTController,
} from '../services/speechService';
import { callOpenRouter, callOpenRouterStream } from '../services/openRouterService';

export interface ChatItem {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
  isError?: boolean;
}

type MedRecProduct = { id: string; name: string; slug: string; category: string; description: string; price: number; stock: number; image_url: string };
type MedRecPayload = { symptoms: string[]; note: string; products: MedRecProduct[] };

const MED_REC_RE = /\n?\[\[MED_REC\]\]([\s\S]*?)\[\[\/MED_REC\]\]/;

export const parseMedRec = (text: string): { cleanText: string; rec: MedRecPayload | null } => {
  const m = (text || '').match(MED_REC_RE);
  if (!m) return { cleanText: text || '', rec: null };
  try {
    const rec = JSON.parse(m[1]) as MedRecPayload;
    return { cleanText: (text || '').replace(MED_REC_RE, '').trim(), rec };
  } catch {
    return { cleanText: (text || '').replace(MED_REC_RE, '').trim(), rec: null };
  }
};

interface ChatPlaygroundProps {
  messages: ChatItem[];
  isLoading: boolean;
  onSendMessage: (query: string) => Promise<string>;
  onRecordVoiceTurn?: (userText: string, aiText: string) => void;
  onClearChat: () => void;
  context?: string;
  uploadedFileName?: string | null;
  onFileUpload?: (file: File, extractedText?: string) => void;
}

export const ChatPlayground: React.FC<ChatPlaygroundProps> = ({
  messages,
  isLoading,
  onSendMessage,
  onRecordVoiceTurn,
  onClearChat,
  context = '',
  uploadedFileName,
  onFileUpload,
}) => {
  const [inputText, setInputText] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [ratedMap, setRatedMap] = useState<Record<string, 'up' | 'down'>>({});
  const [seniorMode, setSeniorMode] = useState(false);
  const [isProcessingDoc, setIsProcessingDoc] = useState(false);
  const [docStatus, setDocStatus] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  // Speech-to-Text State
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [sttMessage, setSttMessage] = useState<string | null>(null);
  const [isVoiceCallDialogOpen, setIsVoiceCallDialogOpen] = useState(false);
  const [isVoiceCallActive, setIsVoiceCallActive] = useState(false);
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [voiceCallPhase, setVoiceCallPhase] = useState<
    'ready' | 'ringing' | 'listening' | 'transcribing' | 'thinking' | 'speaking' | 'error'
  >('ready');
  const [voiceCallError, setVoiceCallError] = useState<string | null>(null);
  const [voiceLastTranscript, setVoiceLastTranscript] = useState<string>('');
  const [voiceLastReply, setVoiceLastReply] = useState<string>('');
  const [showVoiceCaptions, setShowVoiceCaptions] = useState<boolean>(true);
  const [callSeconds, setCallSeconds] = useState(0);

  const chatBottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const sttControllerRef = useRef<SmartSTTController | null>(null);
  const voiceAudioRef = useRef<HTMLAudioElement | null>(null);
  const speakAudioRef = useRef<HTMLAudioElement | null>(null);
  const speakingIdRef = useRef<string | null>(null);
  const audioStopResolverRef = useRef<(() => void) | null>(null);
  const bargeInMonitorRef = useRef<{ stop: () => void } | null>(null);
  const orbRef = useRef<HTMLDivElement | null>(null);
  const orbPulseTimeoutRef = useRef<any>(null);
  const playbackAudioCtxRef = useRef<AudioContext | null>(null);
  const callTurnIdRef = useRef(0);
  const voiceHistoryRef = useRef<Array<{ role: 'user' | 'model'; text: string }>>([]);
  const voiceCallActiveRef = useRef(false);
  const isMicMutedRef = useRef(false);
  const startVoiceListeningRef = useRef<(() => Promise<void>) | null>(null);

  const setOrbLevel = (level: number) => {
    if (orbRef.current) {
      orbRef.current.style.setProperty('--orb-level', Math.max(0, Math.min(1, level)).toFixed(3));
    }
  };

  const stopVoiceAudio = () => {
    bargeInMonitorRef.current?.stop();
    bargeInMonitorRef.current = null;
    audioStopResolverRef.current?.();
    audioStopResolverRef.current = null;
    setOrbLevel(0);
    if (voiceAudioRef.current) {
      voiceAudioRef.current.pause();
      voiceAudioRef.current = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  // Timer lama panggilan aktif (format MM:SS)
  useEffect(() => {
    if (!isVoiceCallActive) {
      setCallSeconds(0);
      return;
    }
    const timer = setInterval(() => {
      setCallSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isVoiceCallActive]);

  // Auto-scroll saat pesan baru muncul atau sedang loading
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  // Cleanup speech synthesis & microphone controller saat komponen ditutup
  useEffect(() => {
    return () => {
      voiceCallActiveRef.current = false;
      callTurnIdRef.current++;
      stopVoiceAudio();
      if (sttControllerRef.current) {
        sttControllerRef.current.cancel();
        sttControllerRef.current = null;
      }
      forceStopAllMicrophones();
    };
  }, []);

  // Fitur Smart Speech-to-Text dengan Auto-Stop Silence Detection
  const toggleSpeechRecognition = async () => {
    // Jika sedang mendengarkan, pengguna dapat klik manual untuk langsung berhenti
    if (isListening) {
      if (sttControllerRef.current) {
        sttControllerRef.current.cancel();
        sttControllerRef.current = null;
      }
      setIsListening(false);
      return;
    }

    if (isTranscribing) return;

    setSttMessage(null);

    const controller = await startSmartSpeechRecognition({
      onInterimResult: (interimText) => {
        // Kata-kata langsung muncul real-time saat pengguna berbicara
        setInputText(interimText);
        if (textareaRef.current) {
          textareaRef.current.style.height = 'auto';
          textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 140)}px`;
        }
      },
      onFinalResult: (finalText) => {
        // Teks final otomatis terisi dan textarea terfokus saat pengguna selesai berbicara
        setInputText(finalText);
        setIsListening(false);
        setIsTranscribing(false);
        setSttMessage(null);

        setTimeout(() => {
          if (textareaRef.current) {
            textareaRef.current.focus();
            textareaRef.current.selectionStart = textareaRef.current.selectionEnd = textareaRef.current.value.length;
            textareaRef.current.style.height = 'auto';
            textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 140)}px`;
          }
        }, 50);
      },
      onStateChange: (state, message) => {
        if (state === 'listening') {
          setIsListening(true);
          setIsTranscribing(false);
          setSttMessage(message || 'Mendengarkan... (otomatis transkrip saat Anda selesai bicara)');
        } else if (state === 'transcribing') {
          setIsListening(false);
          setIsTranscribing(true);
          setSttMessage(message || 'Memproses teks...');
        } else if (state === 'idle') {
          setIsListening(false);
          setIsTranscribing(false);
          if (message) {
            setSttMessage(message);
            setTimeout(() => setSttMessage(null), 3500);
          } else {
            setSttMessage(null);
          }
        }
      },
      onError: (errMsg) => {
        setIsListening(false);
        setIsTranscribing(false);
        setSttMessage(errMsg);
        setTimeout(() => setSttMessage(null), 4000);
      },
    });

    sttControllerRef.current = controller;
  };

  const splitSpeechChunks = (text: string, maxLength = 180): string[] => {
    const normalized = stripMarkdown(text).replace(/\s+/g, ' ').trim();
    if (!normalized) return [];

    const sentences = normalized.split(/(?<=[.!?])\s+/);
    const chunks: string[] = [];
    let current = '';

    for (const sentence of sentences) {
      if ((current + ' ' + sentence).trim().length <= maxLength) {
        current = (current + ' ' + sentence).trim();
      } else {
        if (current) chunks.push(current);
        if (sentence.length <= maxLength) {
          current = sentence;
        } else {
          const words = sentence.split(' ');
          let part = '';
          for (const word of words) {
            if ((part + ' ' + word).trim().length <= maxLength) {
              part = (part + ' ' + word).trim();
            } else {
              if (part) chunks.push(part);
              part = word;
            }
          }
          current = part;
        }
      }
    }

    if (current) chunks.push(current);
    return chunks;
  };

  const pauseListening = () => {
    sttControllerRef.current?.pause?.();
  };

  const resumeListening = () => {
    sttControllerRef.current?.resume?.();
  };

  const createAgentAudio = (blob: Blob): HTMLAudioElement => {
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.addEventListener('ended', () => URL.revokeObjectURL(url), { once: true });
    audio.addEventListener('error', () => URL.revokeObjectURL(url), { once: true });
    return audio;
  };

  const playAudioElement = (
    audio: HTMLAudioElement,
    revokeUrl?: string,
    syncHooks?: {
      estimatedDurationSec?: number;
      onPlaying?: () => void;
      onProgress?: (ratio: number) => void;
    },
  ): Promise<boolean> => {
    return new Promise((resolve) => {
      // Hentikan audio sebelumnya agar tidak terjadi suara ganda (double speak)
      if (voiceAudioRef.current && voiceAudioRef.current !== audio) {
        try {
          voiceAudioRef.current.pause();
        } catch (_) {}
        voiceAudioRef.current = null;
      }

      if (!voiceCallActiveRef.current) {
        if (revokeUrl) URL.revokeObjectURL(revokeUrl);
        resolve(false);
        return;
      }

      let settled = false;
      let orbRaf = 0;
      let progressRaf = 0;
      let maxRatio = 0;
      let analyserNode: AnalyserNode | null = null;
      let sourceNode: MediaElementAudioSourceNode | null = null;
      voiceAudioRef.current = audio;

      const startOrbReactive = () => {
        syncHooks?.onPlaying?.();

        if (syncHooks?.onProgress) {
          const estSec = Math.max(1.2, syncHooks.estimatedDurationSec || 2.5);
          const tickProgress = () => {
            if (settled) return;
            const dur =
              Number.isFinite(audio.duration) && audio.duration > 0
                ? audio.duration
                : estSec;
            const rawRatio =
              Number.isFinite(audio.duration) && audio.duration > 0
                ? Math.min(1, (audio.currentTime + 0.08) / dur)
                : Math.min(0.95, (audio.currentTime + 0.08) / dur);
            if (rawRatio > maxRatio) {
              maxRatio = rawRatio;
              syncHooks.onProgress?.(maxRatio);
            }
            progressRaf = requestAnimationFrame(tickProgress);
          };
          progressRaf = requestAnimationFrame(tickProgress);
        }

        try {
          const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
          if (!AudioCtx) return;
          if (!playbackAudioCtxRef.current || playbackAudioCtxRef.current.state === 'closed') {
            playbackAudioCtxRef.current = new AudioCtx();
          }
          const ctx = playbackAudioCtxRef.current;
          if (ctx.state === 'suspended') {
            void ctx.resume();
          }
          sourceNode = ctx.createMediaElementSource(audio);
          analyserNode = ctx.createAnalyser();
          analyserNode.fftSize = 64;
          sourceNode.connect(analyserNode);
          analyserNode.connect(ctx.destination);
          const bins = new Uint8Array(analyserNode.frequencyBinCount);
          const pump = () => {
            if (settled || !analyserNode) return;
            analyserNode.getByteFrequencyData(bins);
            let sum = 0;
            for (let i = 0; i < bins.length; i++) sum += bins[i];
            const avg = sum / (bins.length * 255);
            setOrbLevel(Math.min(1, avg * 2.4));
            orbRaf = requestAnimationFrame(pump);
          };
          orbRaf = requestAnimationFrame(pump);
        } catch {
          // Fallback jika MediaElementSource tidak tersedia
        }
      };

      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        if (orbRaf) cancelAnimationFrame(orbRaf);
        if (progressRaf) cancelAnimationFrame(progressRaf);
        setOrbLevel(0);
        try {
          sourceNode?.disconnect();
          analyserNode?.disconnect();
        } catch (_) {}
        if (audioStopResolverRef.current === forceStop) {
          audioStopResolverRef.current = null;
        }
        if (voiceAudioRef.current === audio) {
          voiceAudioRef.current = null;
        }
        if (revokeUrl) URL.revokeObjectURL(revokeUrl);
        resolve(ok);
      };

      const forceStop = () => {
        audio.pause();
        finish(false);
      };
      audioStopResolverRef.current = forceStop;

      audio.addEventListener('playing', startOrbReactive, { once: true });
      audio.onended = () => {
        syncHooks?.onProgress?.(1);
        finish(true);
      };
      audio.onerror = () => finish(false);
      audio.play().catch(() => finish(false));
    });
  };

  const playAudioBlob = (blob: Blob): Promise<boolean> => {
    const audio = createAgentAudio(blob);
    return playAudioElement(audio);
  };

  const playRingbackTone = async (durationMs = 1050): Promise<void> => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(ctx.destination);

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.frequency.value = 425;
      osc2.frequency.value = 440;
      osc1.connect(gain);
      osc2.connect(gain);

      const now = ctx.currentTime;
      // Dua dering lembut khas nada sambung telepon (~1 detik)
      gain.gain.setValueAtTime(0.035, now);
      gain.gain.setValueAtTime(0, now + 0.42);
      gain.gain.setValueAtTime(0.035, now + 0.6);
      gain.gain.setValueAtTime(0, now + 1.02);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 1.05);
      osc2.stop(now + 1.05);

      await new Promise((r) => setTimeout(r, durationMs));
      await ctx.close().catch(() => {});
    } catch {
      // Abaikan jika browser memblokir AudioContext
    }
  };

  const speakVoiceReply = async (
    text: string,
    allowBargeIn = true,
    syncHooks?: {
      onPlaying?: () => void;
      onRevealedText?: (revealed: string) => void;
    },
  ): Promise<boolean> => {
    pauseListening();
    const myTurnId = callTurnIdRef.current;

    const activateBargeIn = () => {
      if (!allowBargeIn || !voiceCallActiveRef.current || isMicMutedRef.current || bargeInMonitorRef.current) return;
      void startBargeInDetector(() => {
        if (!voiceCallActiveRef.current || callTurnIdRef.current !== myTurnId) return;
        callTurnIdRef.current++;
        stopVoiceAudio();
        void startVoiceListeningRef.current?.();
      }).then((monitor) => {
        if (voiceCallActiveRef.current && callTurnIdRef.current === myTurnId) {
          bargeInMonitorRef.current = monitor;
        } else {
          monitor.stop();
        }
      });
    };

    try {
      // Kirim seluruh jawaban dalam 1 stream TTS tunggal agar suara Clara 100% konsisten dari awal hingga akhir
      const deepgramChunks = splitSpeechChunks(text, 1400);
      if (deepgramChunks.length === 0) return true;

      let completedPrefix = '';
      let notifiedPlaying = false;

      try {
        for (const chunk of deepgramChunks) {
          if (!voiceCallActiveRef.current || callTurnIdRef.current !== myTurnId) return false;
          const words = chunk.split(/\s+/).filter(Boolean);
          const ttsUrl = `/api/tts?text=${encodeURIComponent(chunk)}`;
          const audio = new Audio(ttsUrl);
          audio.preload = 'auto';
          audio.addEventListener('playing', activateBargeIn, { once: true });
          const played = await playAudioElement(audio, undefined, {
            estimatedDurationSec: Math.max(1.2, chunk.length / 15),
            onPlaying: () => {
              if (!voiceCallActiveRef.current || callTurnIdRef.current !== myTurnId) return;
              if (!notifiedPlaying) {
                notifiedPlaying = true;
                syncHooks?.onPlaying?.();
              }
              if (words.length > 0 && syncHooks?.onRevealedText) {
                const initialCount = Math.min(words.length, 2);
                const partialChunk = words.slice(0, initialCount).join(' ');
                syncHooks.onRevealedText(
                  completedPrefix ? `${completedPrefix} ${partialChunk}` : partialChunk,
                );
              }
            },
            onProgress: (ratio) => {
              if (!voiceCallActiveRef.current || callTurnIdRef.current !== myTurnId) return;
              if (!syncHooks?.onRevealedText || words.length === 0) return;
              const visibleCount = Math.max(
                1,
                Math.min(words.length, Math.ceil(ratio * words.length)),
              );
              const partialChunk = words.slice(0, visibleCount).join(' ');
              syncHooks.onRevealedText(
                completedPrefix ? `${completedPrefix} ${partialChunk}` : partialChunk,
              );
            },
          });
          if (!played) {
            if (!voiceCallActiveRef.current || callTurnIdRef.current !== myTurnId) return false;
            throw new Error('Gagal memutar audio Deepgram.');
          }
          completedPrefix = completedPrefix ? `${completedPrefix} ${chunk}` : chunk;
        }
        return true;
      } catch (dgErr) {
        if (!voiceCallActiveRef.current || callTurnIdRef.current !== myTurnId) return false;
        console.warn('Deepgram TTS gagal:', dgErr);
        setVoiceCallError('Suara asisten gagal dimuat. Coba lagi.');
        setVoiceCallPhase('error');
        return false;
      }
    } finally {
      if (voiceCallActiveRef.current) {
        resumeListening();
      }
      bargeInMonitorRef.current?.stop();
      bargeInMonitorRef.current = null;
    }
  };

  const handleVoiceQuery = async (transcript: string) => {
    if (!voiceCallActiveRef.current) return;

    const myTurnId = ++callTurnIdRef.current;
    sttControllerRef.current = null;
    setVoiceCallError(null);
    setVoiceLastTranscript(transcript);
    setVoiceLastReply('');
    setOrbLevel(0);
    setVoiceCallPhase('thinking');

    try {
      const reply = await callOpenRouterStream({
        userQuery: transcript,
        chatHistory: voiceHistoryRef.current,
        context,
        voiceMode: true,
      });
      if (!voiceCallActiveRef.current || callTurnIdRef.current !== myTurnId) return;

      voiceHistoryRef.current = [
        ...voiceHistoryRef.current.slice(-18),
        { role: 'user', text: transcript },
        { role: 'model', text: reply },
      ];
      onRecordVoiceTurn?.(transcript, reply);

      // Tahan caption hingga audio benar-benar mulai berbunyi ('playing'), lalu munculkan kata demi kata seiring suara Clara
      await speakVoiceReply(reply, true, {
        onPlaying: () => {
          if (voiceCallActiveRef.current && callTurnIdRef.current === myTurnId) {
            setVoiceCallPhase('speaking');
          }
        },
        onRevealedText: (revealed) => {
          if (voiceCallActiveRef.current && callTurnIdRef.current === myTurnId) {
            setVoiceLastReply(revealed);
          }
        },
      });
      if (voiceCallActiveRef.current && callTurnIdRef.current === myTurnId) {
        await new Promise((resolve) => setTimeout(resolve, 100));
        if (voiceCallActiveRef.current && callTurnIdRef.current === myTurnId) {
          await startVoiceListeningRef.current?.();
        }
      }
    } catch (error) {
      if (!voiceCallActiveRef.current || callTurnIdRef.current !== myTurnId) return;
      setVoiceCallError(
        error instanceof Error ? error.message : 'Terjadi kendala saat memproses pertanyaan.',
      );
      setVoiceCallPhase('error');
    }
  };

  const startVoiceListening = async () => {
    if (!voiceCallActiveRef.current) return;
    setVoiceLastReply('');
    setVoiceLastTranscript('');
    if (isMicMutedRef.current) {
      setOrbLevel(0);
      setVoiceCallPhase('listening');
      return;
    }

    sttControllerRef.current?.cancel();
    sttControllerRef.current = null;
    setVoiceCallError(null);
    try {
      const controller = await startSmartSpeechRecognition({
        forceDeepgram: false,
        silenceStopMs: 480,
        onInterimResult: (interim) => {
          if (voiceCallActiveRef.current) {
            setVoiceLastTranscript(interim);
            setOrbLevel(0.45 + Math.min(0.4, (interim.length % 7) * 0.06));
            if (orbPulseTimeoutRef.current) clearTimeout(orbPulseTimeoutRef.current);
            orbPulseTimeoutRef.current = setTimeout(() => setOrbLevel(0.12), 220);
          }
        },
        onFinalResult: (transcript) => {
          void handleVoiceQuery(transcript);
        },
        onStateChange: (state, message) => {
          if (!voiceCallActiveRef.current) return;
          if (state === 'listening') {
            setVoiceCallPhase('listening');
          } else if (state === 'transcribing') {
            setVoiceCallPhase('transcribing');
          } else if (message) {
            const noSpeech = /tidak ada suara|tidak terdeteksi|no[ -]?speech/i.test(message);
            if (noSpeech) {
              // Jangan tampilkan error; ulangi mendengarkan agar percakapan tetap berjalan.
              sttControllerRef.current?.cancel?.();
              sttControllerRef.current = null;
              if (voiceCallActiveRef.current) {
                setTimeout(() => {
                  if (voiceCallActiveRef.current) void startVoiceListening();
                }, 400);
              }
              return;
            }
            setVoiceCallError(message);
            setVoiceCallPhase('error');
          }
        },
        onError: (message) => {
          if (!voiceCallActiveRef.current) return;
          const lower = String(message || '').toLowerCase();
          if (lower.includes('no-speech') || lower.includes('aborted')) {
            // Kesalahan sementara; ulangi mendengarkan, jangan tampilkan error.
            sttControllerRef.current?.cancel?.();
            sttControllerRef.current = null;
            setTimeout(() => {
              if (voiceCallActiveRef.current) void startVoiceListening();
            }, 400);
            return;
          }
          setVoiceCallError(message);
          setVoiceCallPhase('error');
        },
      });

      if (!voiceCallActiveRef.current) {
        controller.cancel();
        return;
      }
      sttControllerRef.current = controller;
    } catch (error) {
      if (!voiceCallActiveRef.current) return;
      setVoiceCallError(
        error instanceof Error ? error.message : 'Tidak dapat memulai mikrofon.',
      );
      setVoiceCallPhase('error');
    }
  };
  startVoiceListeningRef.current = startVoiceListening;

  const handleStartVoiceCall = async () => {
    if (!('speechSynthesis' in window)) {
      setVoiceCallError('Fitur suara tidak didukung oleh browser ini.');
      setVoiceCallPhase('error');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setVoiceCallError('Browser ini tidak mendukung perekaman suara yang dibutuhkan Deepgram.');
      setVoiceCallPhase('error');
      return;
    }

    voiceCallActiveRef.current = true;
    isMicMutedRef.current = false;
    setIsMicMuted(false);
    // Warisi riwayat percakapan roomchat saat ini agar AI telepon langsung mengenal konteks (mis. nama user)
    voiceHistoryRef.current = messages
      .filter((m) => !m.isError)
      .slice(-20)
      .map((m) => ({
        role: m.sender === 'user' ? ('user' as const) : ('model' as const),
        text: m.text,
      }));
    setIsVoiceCallActive(true);
    setVoiceCallError(null);
    setVoiceLastTranscript('');
    setVoiceLastReply('');
    setVoiceCallPhase('ringing');

    const myTurnId = ++callTurnIdRef.current;
    try {
      const timeGreeting = getIndonesianGreetingForNow();
      // Mainkan nada sambung telepon sambil menyiapkan sapaan AI secara paralel
      const [greetingText] = await Promise.all([
        callOpenRouter({
          userQuery: `Saya baru saja memulai panggilan telepon dengan Anda. Sapa saya dengan "${timeGreeting}" secara singkat, alami, dan ramah dalam satu kalimat saja, sebutkan nama Anda Clara dari RS Umbrella, lalu tanyakan ada yang bisa dibantu.`,
          chatHistory: voiceHistoryRef.current,
          context,
          voiceMode: true,
        }),
        playRingbackTone(1050),
      ]);
      if (!voiceCallActiveRef.current || callTurnIdRef.current !== myTurnId) return;
      voiceHistoryRef.current = [
        ...voiceHistoryRef.current.slice(-18),
        { role: 'model', text: greetingText },
      ];
      await speakVoiceReply(greetingText, false, {
        onPlaying: () => {
          if (voiceCallActiveRef.current && callTurnIdRef.current === myTurnId) {
            setVoiceCallPhase('speaking');
          }
        },
        onRevealedText: (revealed) => {
          if (voiceCallActiveRef.current && callTurnIdRef.current === myTurnId) {
            setVoiceLastReply(revealed);
          }
        },
      });
    } catch (err) {
      if (!voiceCallActiveRef.current || callTurnIdRef.current !== myTurnId) return;
      setVoiceCallError(
        err instanceof Error ? err.message : 'Gagal terhubung ke Asisten AI.',
      );
      setVoiceCallPhase('error');
      return;
    }

    if (voiceCallActiveRef.current && callTurnIdRef.current === myTurnId) {
      await new Promise((resolve) => setTimeout(resolve, 120));
      await startVoiceListeningRef.current?.();
    }
  };

  const handleToggleMicMute = () => {
    const nextMuted = !isMicMutedRef.current;
    isMicMutedRef.current = nextMuted;
    setIsMicMuted(nextMuted);
    if (nextMuted) {
      sttControllerRef.current?.cancel();
      sttControllerRef.current = null;
      bargeInMonitorRef.current?.stop();
      bargeInMonitorRef.current = null;
    } else if (voiceCallActiveRef.current && voiceCallPhase === 'listening') {
      void startVoiceListeningRef.current?.();
    }
  };

  const handleEndVoiceCall = () => {
    voiceCallActiveRef.current = false;
    isMicMutedRef.current = false;
    setIsMicMuted(false);
    callTurnIdRef.current++;
    voiceHistoryRef.current = [];
    setIsVoiceCallActive(false);
    sttControllerRef.current?.cancel();
    sttControllerRef.current = null;
    stopVoiceAudio();
    forceStopAllMicrophones();
    setVoiceCallPhase('ready');
  };

  const handleCloseVoiceCallDialog = () => {
    handleEndVoiceCall();
    setIsVoiceCallDialogOpen(false);
    setVoiceCallError(null);
    setVoiceCallPhase('ready');
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || isLoading) return;
    onSendMessage(trimmed);
    setInputText('');

    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleTextareaInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputText(e.target.value);
    // Auto-expand textarea up to 140px
    const target = e.target;
    target.style.height = 'auto';
    target.style.height = `${Math.min(target.scrollHeight, 140)}px`;
  };

  const handleCopyText = (id: string, text: string) => {
    // Bersihkan format markdown (seperti **, *, ###, #, dll) saat disalin ke clipboard
    const cleanText = stripMarkdown(text.replace(MED_REC_RE, ''));
    navigator.clipboard.writeText(cleanText);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  // Handler paste untuk mencegah tanda bintang (*) dan pagar (#) masuk ke input box
  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const pasteData = e.clipboardData.getData('text');
    if (!pasteData) return;

    // Jika teks yang ditempel mengandung karakter format markdown (*, **, #, >)
    if (/(\*\*|\*|#{1,6}\s+|^>\s+)/m.test(pasteData)) {
      e.preventDefault();
      const cleaned = stripMarkdown(pasteData);

      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const currentVal = target.value;
      const nextVal = currentVal.substring(0, start) + cleaned + currentVal.substring(end);

      setInputText(nextVal);

      // Sesuaikan tinggi textarea dan posisi kursor
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = textareaRef.current.selectionEnd = start + cleaned.length;
          textareaRef.current.style.height = 'auto';
          textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 140)}px`;
        }
      }, 0);
    }
  };

  const loadPdfJs = async () => {
    const w = window as any;
    if (w.__pdfjsLib) return w.__pdfjsLib;
    if (!w.__pdfjsPromise) {
      w.__pdfjsPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.type = 'module';
        script.textContent = `
          import * as pdfjsLib from 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/pdf.min.mjs';
          pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/pdf.worker.min.mjs';
          window.__pdfjsLib = pdfjsLib;
          window.dispatchEvent(new Event('pdfjs-loaded'));
        `;
        script.onerror = () => reject(new Error('Gagal memuat pdf.js'));
        document.head.appendChild(script);
        const onLoaded = () => resolve(w.__pdfjsLib);
        window.addEventListener('pdfjs-loaded', onLoaded, { once: true });
      });
    }
    return w.__pdfjsPromise;
  };

  const extractPdfText = async (file: File): Promise<{ pages: number; text: string }> => {
    const pdfjsLib = await loadPdfJs();
    const data = new Uint8Array(await file.arrayBuffer());
    const pdf = await pdfjsLib.getDocument({ data }).promise;
    const pageCount = pdf.numPages;
    const pageTexts: string[] = [];
    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const text = content.items.map((item: any) => item.str + (item.hasEOL ? '\n' : ' ')).join('');      pageTexts.push(text.trim());
    }
    await pdf.destroy();
    const text = pageTexts.join('\n\n').replace(/[ \t]+/g, ' ').trim();
    return { pages: pageCount, text };
  };

  const handleDocUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setIsProcessingDoc(true);
    setDocStatus('');
    let success = 0;
    for (const file of files) {
      try {
        let text = '';
        const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
        if (isPdf) {
          const res = await extractPdfText(file);
          text = res.text;
          if (!text) continue;
        } else {
          text = await file.text();
        }
        onFileUpload?.(file, text);
        success++;
      } catch (err) {
        console.warn('Gagal membaca berkas:', file.name, err);
      }
    }
    setDocStatus(success > 0 ? `${success} dokumen berhasil dibaca (surat rujukan tersimpan)` : 'Tidak ada dokumen yang dapat dibaca');
    setIsProcessingDoc(false);
    if (e.target) e.target.value = '';
  };

  const handleRate = (id: string, type: 'up' | 'down') => {
    setRatedMap((prev) => ({ ...prev, [id]: type }));
  };

  // Fitur Text-to-Speech (Membacakan jawaban dalam Bahasa Indonesia via Deepgram TTS)
  const handleToggleSpeak = async (id: string, text: string) => {
    // Stop jika sedang membacakan item yang sama
    if (speakingId === id) {
      if (speakAudioRef.current) {
        speakAudioRef.current.pause();
        speakAudioRef.current = null;
      }
      window.speechSynthesis.cancel();
      speakingIdRef.current = null;
      setSpeakingId(null);
      return;
    }

    // Hentikan audio sebelumnya
    if (speakAudioRef.current) {
      speakAudioRef.current.pause();
      speakAudioRef.current = null;
    }
    window.speechSynthesis.cancel();
    speakingIdRef.current = id;

    const cleanSpeech = text
      .replace(MED_REC_RE, '')
      .replace(/\*\*/g, '')
      .replace(/�/g, '')
      .replace(/[#*_-]/g, ' ')
      .trim();

    if (!cleanSpeech) {
      speakingIdRef.current = null;
      setSpeakingId(null);
      return;
    }
    setSpeakingId(id);
    try {
      let audio: HTMLAudioElement;
      let revokeAfter: string | null = null;
      if (cleanSpeech.length <= 1200) {
        audio = new Audio(`/api/tts?text=${encodeURIComponent(cleanSpeech)}`);
        audio.preload = 'auto';
      } else {
        const blob = await synthesizeSpeech(cleanSpeech);
        if (speakingIdRef.current !== id) return; // dibatalkan
        const url = URL.createObjectURL(blob);
        revokeAfter = url;
        audio = new Audio(url);
      }
      speakAudioRef.current = audio;
      audio.onended = () => {
        if (revokeAfter) URL.revokeObjectURL(revokeAfter);
        speakAudioRef.current = null;
        speakingIdRef.current = null;
        setSpeakingId(null);
      };
      audio.onerror = () => {
        if (revokeAfter) URL.revokeObjectURL(revokeAfter);
        speakAudioRef.current = null;
        speakingIdRef.current = null;
        setSpeakingId(null);
      };
      await audio.play();
    } catch (err) {
      console.warn('Deepgram TTS gagal:', err);
      speakingIdRef.current = null;
      setSpeakingId(null);
    }
  };

  // 4 Topik Pertanyaan Populer Unggulan (Kompak, Elegan & Pas di Layar)
  const featuredQuestions = [
    {
      badge: 'Informasi Rumah Sakit',
      title: 'Kamar Rawat Inap',
      desc: 'Tanyakan informasi kamar yang ingin diketahui',
      query: 'Apa informasi umum yang dapat diperoleh tentang kamar rawat inap?',
      icon: Info,
    },
    {
      badge: 'Jadwal',
      title: 'Jadwal Dokter',
      desc: 'Tanyakan jadwal dokter atau poliklinik',
      query: 'Di mana saya bisa memperoleh informasi jadwal dokter?',
      icon: Info,
    },
    {
      badge: 'Administrasi',
      title: 'BPJS & Asuransi',
      desc: 'Tanyakan informasi administrasi dan penjamin',
      query: 'Di mana saya bisa memperoleh informasi administrasi BPJS dan asuransi?',
      icon: Info,
    },
    {
      badge: 'Keselamatan',
      title: 'Bantuan Darurat',
      desc: 'Tanyakan langkah umum saat keadaan darurat',
      query: 'Apa langkah umum yang perlu dilakukan saat terjadi keadaan darurat?',
      icon: ShieldAlert,
    },
  ];

  // Saran Pertanyaan Cepat Mengambang di Atas Input (Bersih, merah-putih-hitam tanpa warna lain)
  const quickSuggestions = [
    { label: 'Informasi Kamar', query: 'Di mana saya bisa memperoleh informasi kamar rawat inap?' },
    { label: 'Jadwal Dokter', query: 'Di mana saya bisa memperoleh informasi jadwal dokter?' },
    { label: 'BPJS & Asuransi', query: 'Di mana saya bisa memperoleh informasi BPJS dan asuransi?' },
    { label: 'Layanan Darurat', query: 'Apa langkah umum yang perlu dilakukan saat keadaan darurat?' },
  ];

  // Helper format teks dengan highlight medis cerdas & nomor telepon interaktif
  const renderFormattedText = (text: string) => {
    const lines = text.split('\n');
    return lines.map((rawLine, lineIdx) => {
      let line = rawLine;

      // 1. Deteksi dan hilangkan Header Markdown (#, ##, ###, dst.) agar tidak muncul tanda pagar di layar
      const headerMatch = line.match(/^(#{1,6})\s+(.*)$/);
      let isHeader = false;
      let headerLevel = 0;
      if (headerMatch) {
        isHeader = true;
        headerLevel = headerMatch[1].length;
        line = headerMatch[2]; // Hilangkan tanda '#'
      }

      // 2. Deteksi Blockquote (>)
      let isQuote = false;
      if (line.trim().startsWith('>')) {
        isQuote = true;
        line = line.replace(/^>\s*/, '');
      }

      // 3. Deteksi bullet point (termasuk •, -, atau *)
      const isBullet = line.trim().startsWith('•') || line.trim().startsWith('-') || line.trim().startsWith('* ');
      const cleanLine = isBullet ? line.replace(/^[\s•*-]+/, '').trim() : line;

      // 4. Split formatting: Bold (**teks**) dan Italic (*teks*)
      const parts = cleanLine.split(/(\*\*.*?\*\*|\*.*?\*)/g);
      const formattedParts = parts.map((part, partIdx) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          const content = part.slice(2, -2);
          return (
            <strong key={partIdx} className="font-bold text-slate-900">
              {content}
            </strong>
          );
        }

        if (part.startsWith('*') && part.endsWith('*')) {
          return (
            <em key={partIdx} className="italic text-slate-700">
              {part.slice(1, -1)}
            </em>
          );
        }

        return part;
      });

      if (isHeader) {
        return (
          <div
            key={lineIdx}
            className={`font-bold text-slate-900 ${
              headerLevel <= 2 ? 'text-base sm:text-lg mt-3.5 mb-1.5' : 'text-sm sm:text-base mt-2.5 mb-1'
            }`}
          >
            {formattedParts}
          </div>
        );
      }

      if (isQuote) {
        return (
          <div
            key={lineIdx}
            className="my-2 pl-3 border-l-2 border-[#E11D48] bg-rose-50/50 py-1 rounded-r text-slate-700 italic"
          >
            {formattedParts}
          </div>
        );
      }

      if (isBullet) {
        return (
          <div key={lineIdx} className="flex items-start space-x-2.5 my-1.5 pl-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#E11D48] mt-2 flex-shrink-0" />
            <div className="flex-1 text-slate-800">{formattedParts}</div>
          </div>
        );
      }

      return (
        <div
          key={lineIdx}
          className={lineIdx > 0 && lines[lineIdx - 1] === '' ? 'mt-2.5 text-slate-800' : 'text-slate-800'}
        >
          {formattedParts}
        </div>
      );
    });
  };

  return (
    <div className="chat-playground flex-1 h-full min-h-0 flex flex-col bg-slate-50/70 select-text relative">

      {/* Area Chat Utama: Berpusat, Nyaman & Pas Layar */}
      <div className="chat-scroll-area flex-1 overflow-y-auto px-3.5 sm:px-6 py-3 min-h-0 flex flex-col items-center justify-start">
        <div className={`w-full max-w-3xl flex-1 flex flex-col ${messages.length === 0 ? 'justify-start' : 'justify-between'}`}>

          {messages.length === 0 ? (
            /* ============================================================ */
            /* EMPTY STATE: Tampilan Awal yang Tenang & Terstruktur         */
            /* ============================================================ */
            <div className="chat-empty-state my-auto py-3 sm:py-4 flex flex-col items-center text-center select-none w-full max-w-2xl mx-auto">

              {/* Logo RS Umbrella */}
              <div className="mb-3 sm:mb-4 w-12 h-12 rounded-2xl bg-[#E11D48] flex items-center justify-center text-white shadow-sm ring-4 ring-rose-50">
                <UmbrellaLogo size={26} />
              </div>

              {/* Judul & Pengantar */}
              <div className="space-y-2.5 px-2">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-3 py-1 text-[11px] font-semibold text-slate-600">
                  <UmbrellaLogo size={13} />
                  <span>Umbrella Customer AI</span>
                  <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#E11D48]" />
                  <span className="font-normal text-slate-500">Asisten virtual</span>
                </div>
                <h1 className="text-xl sm:text-[26px] font-semibold text-[#0F172A] tracking-tight leading-snug">
                  Ada yang bisa kami bantu hari ini?
                </h1>
                <p className="text-[13.5px] sm:text-sm text-slate-600 max-w-lg mx-auto font-normal leading-relaxed">
                  Tanyakan jadwal dokter spesialis, kamar rawat inap, ketentuan rujukan BPJS, atau layanan IGD RS Umbrella.
                </p>
              </div>

              {/* Grid 4 Kartu Pertanyaan Populer */}
              <div className="w-full mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                {featuredQuestions.map((item, idx) => {
                  const CardIcon = item.icon;
                  return (
                    <button
                      key={idx}
                      onClick={() => onSendMessage(item.query)}
                      className="group min-h-[72px] p-3.5 rounded-xl bg-white border border-[#E2E8F0] hover:border-[#E11D48] hover:bg-slate-50/70 transition-colors flex items-center justify-between gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] focus-visible:ring-offset-2"
                    >
                      <div className="flex items-center space-x-3 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-600 group-hover:bg-rose-50 group-hover:text-[#E11D48] flex items-center justify-center flex-shrink-0 transition-colors">
                          <CardIcon className="w-4 h-4" strokeWidth={1.75} />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-[#E11D48] leading-tight mb-0.5">
                            {item.badge}
                          </div>
                          <h3 className="font-semibold text-sm text-[#0F172A] truncate">
                            {item.title}
                          </h3>
                          <p className="text-sm text-slate-500 truncate mt-0.5">
                            {item.desc}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#E11D48] flex-shrink-0 transition-colors" />
                    </button>
                  );
                })}
              </div>

              {/* Informasi Keselamatan */}
              <div className="mt-4 flex items-center justify-center space-x-1.5 text-xs text-slate-500 max-w-xl text-center px-2">
                <ShieldAlert className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" strokeWidth={1.75} />
                <span>
                  Untuk kondisi darurat, segera hubungi layanan darurat setempat.
                </span>
              </div>

            </div>
          ) : (
            /* ============================================================ */
            /* CONVERSATION STREAM: Tampilan Obrolan yang Nyaman & Rapi      */
            /* ============================================================ */
            <div className="space-y-6 pb-6 pt-2">

              {messages.map((m, idx) => {
                // PESAN DARI PENGGUNA (USER)
                if (m.sender === 'user') {
                  return (
                    <div key={m.id} className="flex flex-col items-end animate-fade-in">
                      <div className="flex items-end space-x-2 sm:space-x-2.5 max-w-[90%] sm:max-w-[78%]">
                        <div
                          className={`bg-[#0F172A] text-white rounded-2xl rounded-br-xs px-4 py-3 sm:px-5 sm:py-3.5 shadow-sm leading-relaxed text-left font-normal ${seniorMode ? 'text-base sm:text-lg leading-relaxed' : 'text-[13.5px] sm:text-sm'
                            }`}
                        >
                          {m.text}
                        </div>
                        <div className="w-7 h-7 rounded-full bg-slate-300 text-slate-700 flex items-center justify-center flex-shrink-0 text-xs font-bold mb-1 shadow-2xs">
                          <User className="w-4 h-4 text-slate-600" />
                        </div>
                      </div>
                      <span className="text-[11px] text-slate-500 mt-1 mr-9 px-1 tabular-nums">
                        {m.timestamp}
                      </span>
                    </div>
                  );
                }

                // PESAN DARI AI ASSISTANT (UMBRELLA HEALTHCARE)
                const isSpeaking = speakingId === m.id;
                const parsed = parseMedRec(m.text);
                return (
                  <div key={m.id} className="flex items-start space-x-3 text-left group">
                    {/* Avatar RS Umbrella */}
                    <div className="pt-0.5 flex-shrink-0">
                      <div className="w-9 h-9 rounded-xl bg-[#E11D48] flex items-center justify-center text-white">
                        <UmbrellaLogo size={20} />
                      </div>
                    </div>

                    <div className="flex-1 min-w-0 max-w-[90%] sm:max-w-[85%]">
                      {/* Bar Informasi Pengirim */}
                      <div className="flex items-center justify-between gap-2 pb-1.5 px-0.5">
                        <div className="flex items-center space-x-2 min-w-0">
                          <span className="font-semibold text-xs sm:text-sm text-[#0F172A] truncate">
                            Umbrella AI Assistant
                          </span>
                          <span className="text-[11px] text-slate-500 tabular-nums whitespace-nowrap shrink-0">{m.timestamp}</span>
                        </div>

                        {/* Tombol Suara (Text-to-Speech) */}
                        <button
                          onClick={() => handleToggleSpeak(m.id, parsed.cleanText)}
                          className={`inline-flex min-h-[36px] sm:min-h-[32px] items-center space-x-1 text-xs px-2.5 py-1.5 rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] focus-visible:ring-offset-2 ${isSpeaking
                            ? 'bg-rose-50 text-[#BE123C] border-rose-200 font-medium'
                            : 'bg-white text-slate-500 border-[#E2E8F0] hover:text-[#0F172A] hover:border-slate-300'
                            }`}
                          title={isSpeaking ? 'Hentikan suara narasi' : 'Dengarkan jawaban ini dibacakan'}
                          aria-label={isSpeaking ? 'Hentikan suara narasi' : 'Dengarkan jawaban ini dibacakan'}
                        >
                          {isSpeaking ? (
                            <>
                              <VolumeX className="w-3.5 h-3.5" strokeWidth={1.75} />
                              <span className="text-xs">Berhenti</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                              <span className="text-xs hidden sm:inline">Bacakan</span>
                            </>
                          )}
                        </button>
                      </div>

                      {/* Bubble Respon AI Medis */}
                      <div
                        className={`p-3.5 sm:p-5 rounded-2xl rounded-tl-xs border ${m.isError
                          ? 'bg-rose-50 border-rose-200 text-rose-900'
                          : isSpeaking
                            ? 'bg-white border-[#E11D48] text-slate-900'
                            : 'bg-white border-[#E2E8F0] text-slate-800'
                          } ${seniorMode ? 'text-base sm:text-[17px] leading-relaxed sm:leading-loose' : 'text-[13.5px] sm:text-sm leading-relaxed'}`}
                      >
                        {renderFormattedText(parsed.cleanText)}
                      </div>

                      {parsed.rec && parsed.rec.products?.length > 0 && (
                        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {parsed.rec.products.map((p) => (
                            <div key={p.id || p.slug} className="rounded-xl border border-rose-100 bg-rose-50/40 overflow-hidden">
                              <div className="p-3 flex gap-3">
                                <div className="w-16 h-16 rounded-lg bg-white border border-slate-100 overflow-hidden flex-shrink-0">
                                  {p.image_url ? <img src={p.image_url} alt={p.name} className="w-full h-full object-cover" /> : null}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="text-[10px] font-bold uppercase tracking-wide text-rose-600">{p.category || 'Obat'}</p>
                                  <p className="text-sm font-bold text-[#0F172A] leading-snug">{p.name}</p>
                                  <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{p.description}</p>
                                  <p className="text-sm font-extrabold text-[#0F172A] mt-1">Rp {Number(p.price || 0).toLocaleString('id-ID')}</p>
                                </div>
                              </div>
                              <div className="px-3 pb-3">
                                <button
                                  onClick={() => {
                                    window.dispatchEvent(new CustomEvent('umbrella:add-to-cart', { detail: p }));
                                  }}
                                  className="w-full py-2 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-bold transition-colors"
                                >
                                  Tambah ke Keranjang
                                </button>
                              </div>
                            </div>
                          ))}
                          <p className="sm:col-span-2 text-[11px] text-slate-500 px-1">
                            Rekomendasi ini bersifat edukatif. Gunakan sesuai aturan pakai & konsultasikan ke dokter/apoteker bila perlu.
                          </p>
                        </div>
                      )}

                      {/* Action Bar Bawah Pesan AI */}
                      {!m.isError && (
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 px-1">
                          <div className="flex items-center space-x-3">
                            {/* Tombol Salin */}
                            <button
                              onClick={() => handleCopyText(m.id, parsed.cleanText)}
                              className="min-h-[36px] hover:text-slate-700 transition-colors inline-flex items-center space-x-1 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] focus-visible:rounded"
                              title="Salin jawaban ini ke clipboard"
                              aria-label="Salin jawaban ini ke clipboard"
                            >
                              {copiedId === m.id ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-[#E11D48]" />
                                  <span className="text-[#E11D48] font-bold">Tersalin ke Clipboard</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  <span>Salin Teks</span>
                                </>
                              )}
                            </button>

                            {/* Umpan Balik Jempol */}
                            <div className="flex items-center space-x-1 border-l border-slate-200 pl-3">
                              <span className="text-slate-400 mr-1">Bermanfaat?</span>
                              <button
                                onClick={() => handleRate(m.id, 'up')}
                                className={`min-h-9 min-w-9 p-2 rounded-md hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] ${ratedMap[m.id] === 'up' ? 'text-[#E11D48] font-bold bg-rose-50' : 'text-slate-400'
                                  }`}
                                title="Jawaban sangat membantu"
                                aria-label="Jawaban sangat membantu"
                                aria-pressed={ratedMap[m.id] === 'up'}
                              >
                                <ThumbsUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleRate(m.id, 'down')}
                                className={`min-h-9 min-w-9 p-2 rounded-md hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] ${ratedMap[m.id] === 'down' ? 'text-rose-600 font-bold bg-rose-50' : 'text-slate-400'
                                  }`}
                                title="Jawaban kurang membantu"
                                aria-label="Jawaban kurang membantu"
                                aria-pressed={ratedMap[m.id] === 'down'}
                              >
                                <ThumbsDown className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                        </div>
                      )}

                    </div>
                  </div>
                );
              })}

              {/* Status Mengetik AI yang Halus */}
              {isLoading && (
                <div className="flex items-start space-x-3 text-left animate-fade-in select-none">
                  <div className="pt-0.5 flex-shrink-0">
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-[#E11D48] flex items-center justify-center text-white shadow-md animate-pulse">
                      <UmbrellaLogo size={22} />
                    </div>
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 pb-1.5 px-0.5">
                      <span className="font-bold text-xs text-[#0F172A]">Umbrella AI Assistant</span>
                      <span className="text-[10.5px] font-medium text-slate-400">Umbrella sedang menyiapkan jawaban...</span>
                    </div>
                    <div className="inline-flex items-center space-x-3 bg-white px-4 py-3 rounded-2xl rounded-tl-xs border border-[#E2E8F0] shadow-sm">
                      <div className="flex items-center space-x-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#E11D48] typing-dot-1"></span>
                        <span className="w-2.5 h-2.5 rounded-full bg-[#E11D48] typing-dot-2"></span>
                        <span className="w-2.5 h-2.5 rounded-full bg-[#E11D48] typing-dot-3"></span>
                      </div>
                      <span className="text-xs sm:text-sm text-slate-600 font-medium">
                        Asisten Umbrella sedang merangkai jawaban untuk Anda...
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div ref={chatBottomRef} />
            </div>
          )}

        </div>
      </div>

      {/* ============================================================ */}
      {/* FLOATING INPUT DOCK                                          */}
      {/* ============================================================ */}
      <div className="chat-input-dock w-full bg-white border-t border-[#E2E8F0] p-3 flex-shrink-0 select-none z-20">
        <div className="max-w-3xl mx-auto w-full space-y-2">

          {/* Quick Follow-up Chips */}
          <div className="chat-quick-chips flex items-center space-x-2 overflow-x-auto no-scrollbar py-0.5">
            <button
              type="button"
              onClick={() => {
                setIsVoiceCallDialogOpen(true);
                void handleStartVoiceCall();
              }}
              disabled={isLoading || isListening || isTranscribing || isVoiceCallActive}
              className="flex-shrink-0 inline-flex min-h-10 items-center space-x-1.5 px-3 py-2 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-semibold whitespace-nowrap transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] focus-visible:ring-offset-2"
              title="Mulai percakapan suara dengan asisten AI"
              aria-label="Mulai percakapan suara dengan asisten AI"
            >
              <PhoneCall className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              <span>Telepon CS</span>
            </button>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={onClearChat}
                className="flex-shrink-0 inline-flex min-h-10 items-center space-x-1.5 px-3 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-[#E2E8F0] text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48]"
                title="Bersihkan percakapan dan mulai topik baru"
                aria-label="Reset percakapan"
              >
                <RotateCcw className="w-3.5 h-3.5 text-slate-500 shrink-0" strokeWidth={1.75} />
                <span>Reset Chat</span>
              </button>
            )}
            <span className="text-xs font-medium text-slate-400 flex-shrink-0 hidden sm:inline pl-1">
              Saran:
            </span>
            {quickSuggestions.map((chip, idx) => (
              <button
                key={idx}
                type="button"
                disabled={isLoading}
                onClick={() => onSendMessage(chip.query)}
                className="flex-shrink-0 min-h-10 px-3 py-2 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 border border-[#E2E8F0] text-xs font-semibold whitespace-nowrap transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48]"
              >
                {chip.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setSeniorMode((current) => !current)}
              aria-pressed={seniorMode}
              className={`ml-auto flex-shrink-0 min-h-10 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] ${
                seniorMode
                  ? 'border-[#BE123C] bg-rose-50 text-[#BE123C]'
                  : 'border-[#E2E8F0] bg-white text-slate-600 hover:bg-slate-50'
              }`}
              title={seniorMode ? 'Kecilkan ukuran teks' : 'Perbesar ukuran teks'}
            >
              {seniorMode ? <ZoomOut className="h-4 w-4" /> : <ZoomIn className="h-4 w-4" />}
              <span className="hidden sm:inline">Teks {seniorMode ? 'besar' : 'normal'}</span>
            </button>
          </div>

          {/* Status Banner STT (Perekaman & Transkripsi) */}
          {(isListening || isTranscribing || sttMessage) && (
            <div className="mb-2 px-3 py-1.5 rounded-xl text-xs flex items-center justify-between transition-all bg-white border border-rose-200 shadow-sm">
              <div className="flex items-center space-x-2">
                {isListening && (
                  <>
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
                    <span className="font-semibold text-rose-600 animate-pulse">
                      Mendengarkan suara Anda... (Klik tombol mic lagi jika sudah selesai bicara)
                    </span>
                  </>
                )}
                {isTranscribing && (
                  <>
                    <Loader2 className="w-3.5 h-3.5 text-[#E11D48] animate-spin" />
                    <span className="font-semibold text-slate-700">
                      Mentranskripsi suara dengan Deepgram AI...
                    </span>
                  </>
                )}
                {!isListening && !isTranscribing && sttMessage && (
                  <span className="font-medium text-amber-600">{sttMessage}</span>
                )}
              </div>
              {isListening && (
                <button
                  type="button"
                  onClick={toggleSpeechRecognition}
                  className="text-xs font-bold text-rose-600 hover:text-rose-700 underline"
                >
                  Selesai
                </button>
              )}
            </div>
          )}

          {uploadedFileName && (
            <div className="mb-2 text-xs text-emerald-600 font-medium">
              Dokumen terlampir: {uploadedFileName}
            </div>
          )}
          {docStatus && !isProcessingDoc && (
            <div className="mb-2 text-xs text-emerald-600 font-medium">{docStatus}</div>
          )}

          {/* Input Form Bar */}
          <form onSubmit={handleSubmit} className="relative flex items-end bg-slate-50 focus-within:bg-white border border-slate-300 focus-within:border-[#E11D48] focus-within:ring-2 focus-within:ring-rose-100 rounded-2xl p-1.5 transition-all shadow-inner">
            <textarea
              ref={textareaRef}
              rows={1}
              aria-label="Pesan untuk asisten"
              aria-describedby="chat-input-help"
              value={inputText}
              onChange={handleTextareaInput}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              placeholder="Tanyakan layanan rumah sakit, jadwal, kamar rawat inap, atau BPJS..."
              className={`flex-1 min-w-0 py-2 pl-3 pr-2 bg-transparent focus:outline-none resize-none leading-relaxed placeholder:text-slate-400 text-slate-800 transition-all ${seniorMode ? 'text-base' : 'text-sm'
                }`}
              style={{ minHeight: '40px', maxHeight: '120px' }}
            />

            {/* Hidden file input for PDF upload */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.pdf,.md,.json"
              multiple
              onChange={handleDocUpload}
              className="hidden"
            />

            {/* Action Buttons Zone: Clear, Upload PDF, Mic STT, Kirim */}
            <div className="flex items-center space-x-1 sm:space-x-1.5 pb-0.5 pr-0.5 flex-shrink-0">
              {/* Clear Text button */}
              {inputText.trim().length > 0 && !isListening && (
                <button
                  type="button"
                  onClick={() => {
                    setInputText('');
                    if (textareaRef.current) textareaRef.current.style.height = 'auto';
                  }}
                  className="min-h-10 min-w-10 p-2.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-200/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48]"
                  title="Hapus ketikan"
                  aria-label="Hapus ketikan"
                >
                  <X className="w-4 h-4" />
                </button>
              )}

              {/* Tombol Upload PDF/Dokumen */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isProcessingDoc || isLoading}
                className="min-h-10 min-w-10 p-2.5 rounded-xl text-slate-500 hover:text-[#E11D48] hover:bg-rose-50 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48]"
                title="Unggah PDF surat rujukan/dokumen agar chatbot membacanya"
                aria-label="Unggah surat rujukan atau dokumen"
              >
                {isProcessingDoc ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#E11D48]" />
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" /></svg>
                )}
              </button>

              {/* Tombol Mic (Speech-to-Text Deepgram) */}
              <button
                type="button"
                onClick={toggleSpeechRecognition}
                disabled={isTranscribing || isLoading}
                className={`min-h-10 min-w-10 p-2.5 rounded-xl transition-all flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] ${isListening
                  ? 'bg-rose-500 text-white ring-4 ring-rose-200 animate-pulse shadow-md'
                  : isTranscribing
                    ? 'bg-rose-50 text-rose-600 cursor-wait'
                    : 'text-slate-500 hover:text-[#E11D48] hover:bg-rose-50'
                  }`}
                aria-label={isListening ? 'Hentikan rekaman suara' : isTranscribing ? 'Sedang mentranskripsi suara' : 'Mulai input suara'}
                aria-pressed={isListening}
                title={
                  isListening
                    ? 'Sedang merekam... Klik untuk selesai'
                    : isTranscribing
                      ? 'Sedang mentranskripsi suara...'
                      : 'Bicara dengan Suara (Speech-to-Text)'
                }
              >
                {isTranscribing ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#E11D48]" />
                ) : (
                  <Mic className="w-4 h-4" />
                )}
              </button>

              {/* Tombol Kirim */}
              <button
                type="submit"
                disabled={!inputText.trim() || isLoading || isListening}
                className={`min-h-10 p-2.5 sm:px-3.5 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center space-x-1.5 transition-all shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] focus-visible:ring-offset-2 ${!inputText.trim() || isLoading || isListening
                  ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  : 'bg-[#E11D48] hover:bg-[#BE123C] text-white active:scale-95 shadow-rose-500/25'
                  }`}
                title="Kirim pertanyaan ke Asisten AI"
                  aria-label="Kirim pertanyaan"
              >
                <span className="hidden sm:inline">Kirim</span>
                <Send className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              </button>
            </div>
          </form>

          {/* Petunjuk & Catatan Kaki */}
          <div id="chat-input-help" className="flex items-center justify-center sm:justify-between gap-2 text-[11px] text-slate-400 px-1">
            <span className="hidden sm:inline">
              Tekan <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-[#E2E8F0] text-slate-600 font-mono">Enter</kbd> untuk kirim, <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-[#E2E8F0] text-slate-600 font-mono">Shift + Enter</kbd> untuk baris baru
            </span>
            <span className="text-slate-500 text-center">
              RS PT Umbrella Corp • Layanan Informasi Pasien
            </span>
          </div>

        </div>
      </div>

      {isVoiceCallDialogOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="voice-call-title"
          className="fixed inset-0 z-[100] flex flex-col justify-between bg-[#FFFFFF]/95 backdrop-blur-2xl text-[#0F172A] animate-fade-in select-none"
        >
          {/* Minimalist Top Bar (ChatGPT Voice Mode style) */}
          <div className="flex items-center justify-between px-6 pt-5 pb-2 max-w-2xl w-full mx-auto">
            <div className="inline-flex items-center gap-2.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-1.5 shadow-2xs">
              <UmbrellaLogo size={16} />
              <span id="voice-call-title" className="text-xs font-semibold text-[#0F172A]">
                Clara • RS Umbrella
              </span>
              <span className="text-[10.5px] font-medium text-[#64748B]">
                {getTimeZoneLabel()}
              </span>
              {isVoiceCallActive && (
                <>
                  <span className="h-1 w-1 rounded-full bg-slate-300" />
                  <span className="font-mono text-[11px] font-medium tabular-nums text-[#64748B]">
                    {String(Math.floor(callSeconds / 60)).padStart(2, '0')}:
                    {String(callSeconds % 60).padStart(2, '0')}
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowVoiceCaptions((v) => !v)}
                aria-pressed={showVoiceCaptions}
                title={showVoiceCaptions ? 'Sembunyikan teks' : 'Tampilkan teks'}
                aria-label={showVoiceCaptions ? 'Sembunyikan teks' : 'Tampilkan teks'}
                className={`flex h-9 w-9 items-center justify-center rounded-full border transition-colors ${
                  showVoiceCaptions
                    ? 'border-[#FECDD3] bg-rose-50 text-[#BE123C]'
                    : 'border-[#E2E8F0] bg-white text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                <Captions className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleCloseVoiceCallDialog}
                aria-label="Tutup mode suara"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A] transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Centerpiece: Interactive Audio-Reactive ChatGPT Orb */}
          <div className="flex-1 flex flex-col items-center justify-center px-6 text-center max-w-xl w-full mx-auto">
            <button
              type="button"
              onClick={() => {
                if (!isVoiceCallActive) {
                  void handleStartVoiceCall();
                } else if (voiceCallPhase === 'speaking') {
                  callTurnIdRef.current++;
                  stopVoiceAudio();
                  void startVoiceListeningRef.current?.();
                } else if (voiceCallPhase === 'error') {
                  void startVoiceListeningRef.current?.();
                }
              }}
              aria-label={
                voiceCallPhase === 'speaking'
                  ? 'Ketuk untuk menyela Clara'
                  : 'Lingkaran interaktif suara Clara'
              }
              className="group relative flex items-center justify-center focus:outline-none my-4"
            >
              {/* Soft outer ambient halo */}
              <div
                aria-hidden="true"
                className={`absolute -inset-8 rounded-full blur-2xl transition-all duration-500 ${
                  voiceCallPhase === 'speaking'
                    ? 'bg-rose-300/45 scale-110'
                    : voiceCallPhase === 'listening' && !isMicMuted
                      ? 'bg-rose-200/45 scale-105'
                      : voiceCallPhase === 'thinking' || voiceCallPhase === 'ringing'
                        ? 'bg-sky-200/40 animate-pulse'
                        : 'bg-slate-200/40'
                }`}
              />

              {/* Subtle reactive ripple ring */}
              {(voiceCallPhase === 'ringing' ||
                voiceCallPhase === 'speaking' ||
                (voiceCallPhase === 'listening' && !isMicMuted)) && (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full border border-[#E11D48]/25 animate-ping"
                  style={{ animationDuration: voiceCallPhase === 'speaking' ? '1.8s' : '2.4s' }}
                />
              )}

              {/* The Interactive Fluid Orb */}
              <div
                ref={orbRef}
                style={{
                  transform: 'scale(calc(1 + var(--orb-level, 0) * 0.22))',
                  background:
                    voiceCallPhase === 'error'
                      ? 'radial-gradient(circle at 35% 30%, #FDA4AF 0%, #E11D48 55%, #881337 100%)'
                      : voiceCallPhase === 'listening' && isMicMuted
                        ? 'radial-gradient(circle at 35% 30%, #F1F5F9 0%, #CBD5E1 60%, #94A3B8 100%)'
                        : voiceCallPhase === 'thinking' || voiceCallPhase === 'transcribing' || voiceCallPhase === 'ringing'
                          ? 'radial-gradient(circle at 30% 30%, #FFF1F2 0%, #FECDD3 38%, #FDA4AF 72%, #E11D48 100%)'
                          : 'radial-gradient(circle at 32% 28%, #FFFFFF 0%, #FFE4E6 30%, #FB7185 68%, #BE123C 100%)',
                }}
                className={`relative h-44 w-44 sm:h-52 sm:w-52 rounded-full shadow-[0_24px_60px_-15px_rgba(225,29,72,0.45)] transition-[transform,box-shadow] duration-150 ease-out flex items-center justify-center overflow-hidden ${
                  voiceCallPhase === 'thinking' || voiceCallPhase === 'ringing' ? 'animate-pulse' : ''
                }`}
              >
                {/* Internal luminous cloud highlight (ChatGPT orb sheen) */}
                <div
                  aria-hidden="true"
                  className={`absolute -top-6 -left-6 h-36 w-36 rounded-full bg-white/55 blur-xl transition-transform duration-1000 ${
                    voiceCallPhase === 'speaking' || voiceCallPhase === 'thinking'
                      ? 'animate-spin'
                      : ''
                  }`}
                  style={{ animationDuration: '8s' }}
                />
                <div
                  aria-hidden="true"
                  className="absolute -bottom-8 -right-4 h-32 w-32 rounded-full bg-rose-900/20 blur-xl"
                />
                {voiceCallPhase === 'listening' && isMicMuted && (
                  <MicOff className="relative z-10 h-10 w-10 text-slate-600" />
                )}
              </div>
            </button>

            {/* Minimal Status Text */}
            <p className="mt-5 text-sm font-medium text-[#0F172A]" aria-live="polite">
              {voiceCallPhase === 'ready' && 'Ketuk untuk mulai berbicara dengan Clara'}
              {voiceCallPhase === 'ringing' && 'Menyambungkan dengan Clara...'}
              {voiceCallPhase === 'listening' &&
                (isMicMuted ? 'Mikrofon dibisukan' : 'Mendengarkan...')}
              {voiceCallPhase === 'transcribing' && 'Memahami ucapan Anda...'}
              {voiceCallPhase === 'thinking' && 'Clara sedang berpikir...'}
              {voiceCallPhase === 'speaking' && 'Clara berbicara · ketuk bola untuk menyela'}
              {voiceCallPhase === 'error' && 'Terjadi kendala koneksi'}
            </p>

            {voiceCallError && (
              <p
                role="alert"
                className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-[#BE123C]"
              >
                {voiceCallError}
              </p>
            )}
          </div>

          {/* Live Movie-Style Subtitle Bar (Compact 1-2 lines, Sliding Window) */}
          {(() => {
            const toSubtitleSlice = (raw: string, maxWords = 14) => {
              const clean = String(raw || '').replace(/\s+/g, ' ').trim();
              if (!clean) return '';
              const sentences = clean.split(/(?<=[.!?])\s+/);
              const tail = sentences[sentences.length - 1] || clean;
              const words = tail.split(' ');
              if (words.length <= maxWords) return tail;
              return `…${words.slice(-maxWords).join(' ')}`;
            };

            const isClaraSubtitle = voiceCallPhase === 'speaking' && Boolean(voiceLastReply);
            const isUserSubtitle =
              (voiceCallPhase === 'listening' ||
                voiceCallPhase === 'transcribing' ||
                voiceCallPhase === 'thinking') &&
              Boolean(voiceLastTranscript);

            const activeSubtitle = showVoiceCaptions
              ? isClaraSubtitle
                ? toSubtitleSlice(voiceLastReply, 14)
                : isUserSubtitle
                  ? toSubtitleSlice(voiceLastTranscript, 12)
                  : ''
              : '';

            return (
              <div
                aria-live="polite"
                className="px-6 pb-2 min-h-[3.5rem] flex items-end justify-center max-w-xl w-full mx-auto pointer-events-none"
              >
                {activeSubtitle && (
                  <div
                    className={`px-4 py-2 rounded-2xl text-center text-xs sm:text-sm leading-snug max-w-lg line-clamp-2 transition-opacity duration-200 ${
                      isClaraSubtitle
                        ? 'bg-[#0F172A]/85 text-white font-medium shadow-md backdrop-blur-md'
                        : 'bg-slate-900/10 text-[#0F172A] font-normal'
                    }`}
                  >
                    {activeSubtitle}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Minimalist ChatGPT-style Bottom Controls */}
          <div className="px-6 pb-8 pt-3 flex flex-col items-center gap-3 max-w-md w-full mx-auto">
            <div className="flex items-center justify-center gap-6">
              {!isVoiceCallActive ? (
                <button
                  type="button"
                  onClick={handleStartVoiceCall}
                  className="inline-flex items-center justify-center gap-2.5 rounded-full bg-[#0F172A] hover:bg-slate-800 px-7 py-3.5 text-sm font-semibold text-white shadow-lg transition-all active:scale-95"
                >
                  <Mic className="h-4 w-4" />
                  Mulai Bicara
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleToggleMicMute}
                    aria-label={isMicMuted ? 'Aktifkan Mikrofon' : 'Bisukan Mikrofon'}
                    title={isMicMuted ? 'Aktifkan Mikrofon' : 'Bisukan Mikrofon'}
                    className={`flex h-14 w-14 items-center justify-center rounded-full border shadow-sm transition-all active:scale-95 ${
                      isMicMuted
                        ? 'border-rose-200 bg-rose-50 text-[#BE123C]'
                        : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50'
                    }`}
                  >
                    {isMicMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                  </button>

                  {voiceCallPhase === 'error' && (
                    <button
                      type="button"
                      onClick={() => void startVoiceListeningRef.current?.()}
                      aria-label="Coba lagi"
                      title="Coba lagi"
                      className="flex h-14 w-14 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50 shadow-sm transition-all active:scale-95"
                    >
                      <RotateCcw className="h-5 w-5" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleEndVoiceCall}
                    aria-label="Akhiri sesi suara"
                    title="Akhiri sesi suara"
                    className="flex h-14 w-14 items-center justify-center rounded-full bg-[#E11D48] hover:bg-[#BE123C] text-white shadow-lg shadow-rose-500/30 transition-all active:scale-95"
                  >
                    <X className="h-6 w-6" />
                  </button>
                </>
              )}
            </div>
            <p className="text-[11px] text-[#64748B]">
              Suara interaktif RS PT Umbrella Corp · Hindari menyebut NIK atau data sensitif
            </p>
          </div>
        </div>
      )}

    </div>
  );
};
