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
  PhoneOff,
  Loader2,
} from 'lucide-react';
import { UmbrellaLogo } from './UmbrellaLogo';
import { stripMarkdown } from '../services/chatEngine';
import {
  startSmartSpeechRecognition,
  startBargeInDetector,
  forceStopAllMicrophones,
  synthesizeSpeech,
  synthesizeSpeechResponse,
  SmartSTTController,
} from '../services/speechService';
import { callOpenRouter } from '../services/openRouterService';

export interface ChatItem {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
  isError?: boolean;
}

interface ChatPlaygroundProps {
  messages: ChatItem[];
  isLoading: boolean;
  onSendMessage: (query: string) => Promise<string>;
  onClearChat: () => void;
  context?: string;
  uploadedFileName?: string | null;
  onFileUpload?: (file: File, extractedText?: string) => void;
}

export const ChatPlayground: React.FC<ChatPlaygroundProps> = ({
  messages,
  isLoading,
  onSendMessage,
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
  const [voiceCallPhase, setVoiceCallPhase] = useState<
    'ready' | 'listening' | 'transcribing' | 'thinking' | 'speaking' | 'error'
  >('ready');
  const [voiceCallError, setVoiceCallError] = useState<string | null>(null);
  const [callSeconds, setCallSeconds] = useState(0);

  const chatBottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const sttControllerRef = useRef<SmartSTTController | null>(null);
  const voiceAudioRef = useRef<HTMLAudioElement | null>(null);
  const speakAudioRef = useRef<HTMLAudioElement | null>(null);
  const speakingIdRef = useRef<string | null>(null);
  const audioStopResolverRef = useRef<(() => void) | null>(null);
  const bargeInMonitorRef = useRef<{ stop: () => void } | null>(null);
  const callTurnIdRef = useRef(0);
  const lineAudioRef = useRef<Map<string, Blob>>(new Map());
  const voiceHistoryRef = useRef<Array<{ role: 'user' | 'model'; text: string }>>([]);
  const voiceCallActiveRef = useRef(false);
  const startVoiceListeningRef = useRef<(() => Promise<void>) | null>(null);

  const stopVoiceAudio = () => {
    bargeInMonitorRef.current?.stop();
    bargeInMonitorRef.current = null;
    audioStopResolverRef.current?.();
    audioStopResolverRef.current = null;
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

  const AGENT_NAME = 'Asisten layanan pelanggan AI Umbrella';
  const INSTANT_CHECKING_LINE = 'Oke, baik Bapak atau Ibu, akan kami periksa dahulu ya.';
  const CHECKING_LINES = [INSTANT_CHECKING_LINE];
  const STILL_CHECKING_LINE = 'Mohon ditunggu sebentar lagi ya, masih kami periksa.';
  const THANKS_FOR_WAITING_LINES = [
    'Terima kasih sudah menunggu ya.',
    'Baik, terima kasih telah menunggu.',
  ];
  const STILL_CHECKING_DELAY_MS = 5000;
  const SMALL_TALK = /^(halo|hai|oke|ok|baik|siap|sip|iya|ya|makasih|terima kasih)\b/i;

  const pickRandom = (items: string[]) => items[Math.floor(Math.random() * items.length)];

  const needsChecking = (question: string) => !SMALL_TALK.test(question.trim());

  const settlesWithin = <T,>(promise: Promise<T>, ms: number): Promise<boolean> => {
    const settled = promise.then(() => true, () => true);
    const timeout = new Promise<boolean>((resolve) => setTimeout(() => resolve(false), ms));
    return Promise.race([settled, timeout]);
  };

  const getVoiceGreeting = (): string => {
    const hour = new Date().getHours();
    let time = 'malam';
    if (hour >= 4 && hour < 11) time = 'pagi';
    else if (hour >= 11 && hour < 15) time = 'siang';
    else if (hour >= 15 && hour < 18) time = 'sore';

    return `Halo, selamat ${time}! Dengan ${AGENT_NAME}. Ada yang bisa saya bantu?`;
  };

  const preloadLines = async () => {
    const lines = [...CHECKING_LINES, STILL_CHECKING_LINE, ...THANKS_FOR_WAITING_LINES];
    await Promise.allSettled(lines.map((line) => getLineAudio(line)));
  };

  const getLineAudio = async (line: string): Promise<Blob> => {
    const cached = lineAudioRef.current.get(line);
    if (cached) return cached;
    const blob = await synthesizeSpeech(line);
    lineAudioRef.current.set(line, blob);
    return blob;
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

  const streamAudio = (response: Response): HTMLAudioElement => {
    const mediaSource = new MediaSource();
    const objectUrl = URL.createObjectURL(mediaSource);
    const audio = new Audio(objectUrl);
    mediaSource.addEventListener('sourceopen', async () => {
      try {
        const buffer = mediaSource.addSourceBuffer('audio/mpeg');
        const reader = response.body!.getReader();
        for (;;) {
          if (!voiceCallActiveRef.current) break;
          const { done, value } = await reader.read();
          if (done) break;
          buffer.appendBuffer(value);
          await new Promise<void>((resolve) =>
            buffer.addEventListener('updateend', () => resolve(), { once: true }),
          );
        }
        if (mediaSource.readyState === 'open') {
          mediaSource.endOfStream();
        }
      } catch {
        if (mediaSource.readyState === 'open') {
          try {
            mediaSource.endOfStream('network');
          } catch (_) {}
        }
      }
    }, { once: true });
    audio.addEventListener('ended', () => URL.revokeObjectURL(objectUrl), { once: true });
    return audio;
  };

  const playAudioElement = (audio: HTMLAudioElement, revokeUrl?: string): Promise<boolean> => {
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
      voiceAudioRef.current = audio;
      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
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

      audio.onended = () => finish(true);
      audio.onerror = () => finish(false);
      audio.play().catch(() => finish(false));
    });
  };

  const playAudioBlob = (blob: Blob): Promise<boolean> => {
    const audio = createAgentAudio(blob);
    return playAudioElement(audio);
  };

  const streamSpeechResponse = async (response: Response): Promise<boolean> => {
    const contentType = response.headers.get('content-type') || '';
    const canStreamMse =
      contentType.includes('mpeg') &&
      typeof MediaSource !== 'undefined' &&
      MediaSource.isTypeSupported('audio/mpeg') &&
      response.body;

    const backup = response.clone();

    if (!canStreamMse || !response.body) {
      const blob = await backup.blob();
      return playAudioBlob(blob);
    }

    const audio = streamAudio(response);
    const played = await playAudioElement(audio);
    if (played) return true;

    // Fallback ke Blob jika streaming MediaSource gagal diputar
    try {
      const blob = await backup.blob();
      const fallbackAudio = createAgentAudio(blob);
      return await playAudioElement(fallbackAudio);
    } catch {
      return false;
    }
  };

  const speakVoiceReply = async (
    text: string,
    fromCache = false,
    allowBargeIn = true,
  ): Promise<boolean> => {
    pauseListening();
    const myTurnId = callTurnIdRef.current;

    if (allowBargeIn && voiceCallActiveRef.current) {
      bargeInMonitorRef.current?.stop();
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
    }

    try {
      const cachedBlob = fromCache ? lineAudioRef.current.get(text) : undefined;
      if (cachedBlob) {
        return await playAudioBlob(cachedBlob);
      }

      const deepgramChunks = splitSpeechChunks(text, 900);
      if (deepgramChunks.length === 0) return true;

      // 1. Utamakan Deepgram TTS v2 (flux-fitri-id) streaming audio
      try {
        for (const chunk of deepgramChunks) {
          if (!voiceCallActiveRef.current || callTurnIdRef.current !== myTurnId) return false;
          const response = await synthesizeSpeechResponse(chunk);
          if (!voiceCallActiveRef.current || callTurnIdRef.current !== myTurnId) return false;
          const played = await streamSpeechResponse(response);
          if (!played) {
            throw new Error('Gagal memutar audio Deepgram.');
          }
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

  const sayWhileChecking = async (line: string, myTurnId: number) => {
    if (!voiceCallActiveRef.current || callTurnIdRef.current !== myTurnId) return;
    setVoiceCallPhase('speaking');
    await speakVoiceReply(line, true, true);
    if (voiceCallActiveRef.current && callTurnIdRef.current === myTurnId) {
      setVoiceCallPhase('thinking');
    }
  };

  const handleVoiceQuery = async (transcript: string) => {
    if (!voiceCallActiveRef.current) return;

    const myTurnId = ++callTurnIdRef.current;
    sttControllerRef.current = null;
    setVoiceCallError(null);
    setVoiceCallPhase('thinking');

    const replyPromise = callOpenRouter({
      userQuery: transcript,
      chatHistory: voiceHistoryRef.current,
      context,
      voiceMode: true,
    });

    try {
      // Jika AI menjawab cepat (<= 1 detik), langsung putar jawaban utama tanpa jeda kalimat pengisi.
      // Jika > 1 detik, langsung putar "Oke, baik Bapak atau Ibu, akan kami periksa dahulu ya." sambil menunggu.
      if (needsChecking(transcript) && !(await settlesWithin(replyPromise, 1000))) {
        if (!voiceCallActiveRef.current || callTurnIdRef.current !== myTurnId) return;
        await sayWhileChecking(INSTANT_CHECKING_LINE, myTurnId);
        if (
          voiceCallActiveRef.current &&
          callTurnIdRef.current === myTurnId &&
          !(await settlesWithin(replyPromise, STILL_CHECKING_DELAY_MS))
        ) {
          await sayWhileChecking(STILL_CHECKING_LINE, myTurnId);
        }
      }

      const rawReply = await replyPromise;
      if (!voiceCallActiveRef.current || callTurnIdRef.current !== myTurnId) return;

      const reply = rawReply;

      voiceHistoryRef.current = [
        ...voiceHistoryRef.current.slice(-10),
        { role: 'user', text: transcript },
        { role: 'model', text: rawReply },
      ];

      setVoiceCallPhase('speaking');
      const spoken = await speakVoiceReply(reply, false, true);
      if (voiceCallActiveRef.current && callTurnIdRef.current === myTurnId) {
        // Tunggu sebentar agar audio/STT sebelumnya benar-benar selesai, lalu dengarkan lagi.
        await new Promise((resolve) => setTimeout(resolve, 400));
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

    sttControllerRef.current?.cancel();
    sttControllerRef.current = null;
    setVoiceCallError(null);
    try {
      const controller = await startSmartSpeechRecognition({
        forceDeepgram: false,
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
    voiceHistoryRef.current = [];
    setIsVoiceCallActive(true);
    setVoiceCallError(null);

    void preloadLines();

    const greetingText = getVoiceGreeting();
    setVoiceCallPhase('speaking');

    const greeted = await speakVoiceReply(greetingText);
    if (voiceCallActiveRef.current) {
      // Beri jeda agar mikrofon/barge-in detector sepenuhnya dilepas sebelum STT dimulai.
      await new Promise((resolve) => setTimeout(resolve, 400));
      await startVoiceListeningRef.current?.();
    }
  };

  const handleEndVoiceCall = () => {
    voiceCallActiveRef.current = false;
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
    const cleanText = stripMarkdown(text);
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
    setDocStatus(success > 0 ? `${success} dokumen berhasil dibaca` : 'Tidak ada dokumen yang dapat dibaca');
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
      .replace(/\*\*/g, '')
      .replace(/•/g, '')
      .replace(/[#*_-]/g, ' ')
      .trim();

    if (!cleanSpeech) {
      speakingIdRef.current = null;
      setSpeakingId(null);
      return;
    }
    setSpeakingId(id);
    try {
      const blob = await synthesizeSpeech(cleanSpeech);
      if (speakingIdRef.current !== id) return; // dibatalkan
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      speakAudioRef.current = audio;
      audio.onended = () => {
        URL.revokeObjectURL(url);
        speakAudioRef.current = null;
        speakingIdRef.current = null;
        setSpeakingId(null);
      };
      audio.onerror = () => {
        URL.revokeObjectURL(url);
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
    <div className="flex-1 h-full min-h-0 flex flex-col bg-slate-50/70 select-text relative">

      {/* Area Chat Utama: Berpusat, Nyaman & Pas Layar */}
      <div className="flex-1 overflow-y-auto px-3.5 sm:px-6 py-3 min-h-0 flex flex-col items-center justify-start">
        <div className={`w-full max-w-3xl flex-1 flex flex-col ${messages.length === 0 ? 'justify-start' : 'justify-between'}`}>

          {messages.length === 0 ? (
            /* ============================================================ */
            /* EMPTY STATE: Tampilan Awal yang Tenang & Terstruktur         */
            /* ============================================================ */
            <div className="my-auto py-3 sm:py-4 flex flex-col items-center text-center select-none w-full max-w-2xl mx-auto">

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
                          onClick={() => handleToggleSpeak(m.id, m.text)}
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
                        {renderFormattedText(m.text)}
                      </div>

                      {/* Action Bar Bawah Pesan AI */}
                      {!m.isError && (
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 px-1">
                          <div className="flex items-center space-x-3">
                            {/* Tombol Salin */}
                            <button
                              onClick={() => handleCopyText(m.id, m.text)}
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
      <div className="w-full bg-white border-t border-[#E2E8F0] p-3 flex-shrink-0 select-none z-20">
        <div className="max-w-3xl mx-auto w-full space-y-2">

          {/* Quick Follow-up Chips */}
          <div className="flex items-center space-x-2 overflow-x-auto no-scrollbar py-0.5">
            <button
              type="button"
              onClick={() => {
                setVoiceCallError(null);
                setVoiceCallPhase('ready');
                setIsVoiceCallDialogOpen(true);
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
                title="Unggah PDF/Dokumen agar chatbot membacanya"
                aria-label="Unggah dokumen"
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
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="voice-call-title"
            className="w-full max-w-md overflow-hidden rounded-2xl bg-white text-[#0F172A] border border-[#E2E8F0] shadow-xl"
          >
            {/* Header — selaras dengan PlaygroundHeader & bubble chat */}
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E11D48] text-white">
                  <UmbrellaLogo size={20} />
                </div>
                <div>
                  <h2 id="voice-call-title" className="text-sm font-semibold text-[#0F172A]">
                    Umbrella Customer AI
                  </h2>
                  <p className="text-xs text-[#64748B]">Asisten layanan virtual</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {isVoiceCallActive && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 font-mono text-xs font-medium tabular-nums text-[#0F172A]">
                    <span className="h-2 w-2 rounded-full bg-[#E11D48]" />
                    {String(Math.floor(callSeconds / 60)).padStart(2, '0')}:
                    {String(callSeconds % 60).padStart(2, '0')}
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleCloseVoiceCallDialog}
                  className="rounded-lg p-2 text-[#64748B] hover:bg-slate-200/60 hover:text-[#0F172A] transition-colors"
                  aria-label="Tutup percakapan suara"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex flex-col items-center px-6 py-8 text-center">
              <div className="mb-5 flex h-20 w-20 items-center justify-center">
                <div
                  className={`flex h-20 w-20 items-center justify-center rounded-full border transition-colors ${
                    voiceCallPhase === 'listening'
                      ? 'border-[#E11D48] bg-[#E11D48] text-white ring-4 ring-rose-100'
                      : voiceCallPhase === 'speaking'
                        ? 'border-[#0F172A] bg-[#0F172A] text-white ring-4 ring-slate-100'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]'
                  }`}
                >
                  {voiceCallPhase === 'listening' ? (
                    <Mic className="h-7 w-7 stroke-[1.75]" />
                  ) : voiceCallPhase === 'speaking' ? (
                    <Volume2 className="h-7 w-7 stroke-[1.75]" />
                  ) : voiceCallPhase === 'thinking' || voiceCallPhase === 'transcribing' ? (
                    <Loader2 className="h-7 w-7 animate-spin text-[#E11D48]" />
                  ) : (
                    <PhoneCall className="h-7 w-7 stroke-[1.75]" />
                  )}
                </div>
              </div>

              {(voiceCallPhase === 'listening' || voiceCallPhase === 'speaking') && (
                <div className="mb-3 flex items-end justify-center gap-1 h-4" aria-hidden="true">
                  {[0.45, 0.9, 0.65, 1, 0.55, 0.85, 0.45].map((scale, i) => (
                    <span
                      key={i}
                      style={{
                        height: `${Math.round(scale * 16)}px`,
                        animationDelay: `${i * 90}ms`,
                      }}
                      className={`w-1 rounded-full animate-pulse ${
                        voiceCallPhase === 'listening' ? 'bg-[#E11D48]' : 'bg-[#0F172A]'
                      }`}
                    />
                  ))}
                </div>
              )}

              <p className="text-base font-semibold text-[#0F172A]" aria-live="polite">
                {voiceCallPhase === 'ready' && 'Panggilan dengan asisten AI'}
                {voiceCallPhase === 'listening' && 'Mendengarkan pertanyaan Anda'}
                {voiceCallPhase === 'transcribing' && 'Memproses ucapan Anda'}
                {voiceCallPhase === 'thinking' && 'Menyiapkan jawaban'}
                {voiceCallPhase === 'speaking' && 'Asisten AI sedang menjawab'}
                {voiceCallPhase === 'error' && 'Koneksi terganggu'}
              </p>

              <p className="mt-1.5 text-xs leading-relaxed text-[#64748B] max-w-xs">
                {voiceCallPhase === 'ready' &&
                  'Mulai panggilan untuk berbicara langsung seputar jadwal dokter, kamar rawat inap, atau BPJS.'}
                {voiceCallPhase === 'listening' &&
                  'Silakan berbicara, sistem otomatis memproses setelah Anda selesai.'}
                {voiceCallPhase === 'speaking' &&
                  'Anda dapat memotong pembicaraan kapan saja untuk bertanya lagi.'}
                {(voiceCallPhase === 'thinking' || voiceCallPhase === 'transcribing') &&
                  'Mohon tunggu sebentar.'}
              </p>

              {voiceCallError && (
                <p
                  role="alert"
                  className="mt-4 w-full rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-[#BE123C]"
                >
                  {voiceCallError}
                </p>
              )}

              <div className="mt-6 flex w-full flex-col gap-2 sm:flex-row sm:justify-center">
                {!isVoiceCallActive ? (
                  <button
                    type="button"
                    onClick={handleStartVoiceCall}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#E11D48] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#BE123C] transition-colors"
                  >
                    <PhoneCall className="h-4 w-4" />
                    Mulai panggilan
                  </button>
                ) : (
                  <>
                    {voiceCallPhase === 'error' && (
                      <button
                        type="button"
                        onClick={() => void startVoiceListeningRef.current?.()}
                        className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-medium text-[#0F172A] hover:bg-[#F8FAFC] transition-colors"
                      >
                        Coba lagi
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleEndVoiceCall}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F172A] px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 transition-colors"
                    >
                      <PhoneOff className="h-4 w-4" />
                      Akhiri panggilan
                    </button>
                  </>
                )}
              </div>

              <p className="mt-5 text-[11px] text-[#64748B]">
                Layanan suara otomatis dengan asisten AI. Hindari menyebut NIK atau data sensitif.
              </p>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
