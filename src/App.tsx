import React, { useState, useEffect } from 'react';
import { LandingPage } from './components/LandingPage';
import { RoomBookingModal } from './components/RoomBookingModal';
import { PlaygroundHeader } from './components/PlaygroundHeader';
import { ChatPlayground, ChatItem } from './components/ChatPlayground';
import { TutorialModal } from './components/TutorialModal';

import { AuthModal } from './components/AuthModal';
import { useAuth } from './contexts/AuthContext';
import {
  DEFAULT_HOSPITAL_CONTEXT,
  callGeminiLive,
} from './services/geminiService';
import { getCurrentWIB } from './services/chatEngine';
import {
  getOrCreateCurrentSession,
  fetchSessionMessages,
  persistMessage,
  startNewSession,
} from './services/chatSessionService';
import {
  parseReferralText,
  saveReferralLetter,
  loadReferralLetter,
  clearReferralLetter,
  type ReferralLetterData,
} from './services/referralLetterService';
import { recommendMedicines, formatRecommendationText, DEFAULT_PRODUCTS } from './services/marketplaceService';

export const App: React.FC = () => {
  const { user } = useAuth();

  // 1. Status Tampilan Navigasi: 'landing' (Beranda RS) atau 'chatbot' (AI Assistant)
  const [currentView, setCurrentView] = useState<'landing' | 'chatbot'>('landing');

  // 2. Daftar Pesan Percakapan (Bersih dari awal, siap menerima tanya-jawab pasien)
  const [messages, setMessages] = useState<ChatItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Sesi chat persisten (Supabase / localStorage)
  const [sessionId, setSessionId] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const sid = await getOrCreateCurrentSession(user?.id ?? null);
        if (!mounted) return;
        setSessionId(sid);
        const storedMessages = await fetchSessionMessages(sid);
        if (!mounted) return;
        setMessages(storedMessages);
      } catch (e) {
        console.error('Gagal memulihkan sesi chat:', e);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [user?.id]);
  const [isAuthOpen, setIsAuthOpen] = useState<boolean>(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [isRoomBookingOpen, setIsRoomBookingOpen] = useState<boolean>(false);
  const [systemContext] = useState<string>(DEFAULT_HOSPITAL_CONTEXT);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [uploadedDocumentText, setUploadedDocumentText] = useState<string>('');
  const [referralLetter, setReferralLetter] = useState<ReferralLetterData | null>(() => loadReferralLetter());

  // 3. Status Modal Panduan Penggunaan
  const [isTutorialOpen, setIsTutorialOpen] = useState<boolean>(false);

  // Hapus riwayat percakapan di playground (mulai sesi baru)
  const handleClearChat = async () => {
    if (messages.length === 0) return;
    if (window.confirm('Hapus seluruh riwayat percakapan dengan Asisten AI?')) {
      try {
        const newSid = await startNewSession(user?.id ?? null);
        setSessionId(newSid);
        setMessages([]);
      } catch (e) {
        console.error('Gagal membuat sesi baru:', e);
        setMessages([]);
      }
    }
  };

  // Kirim pertanyaan ke Gemini AI
  const handleSendMessage = async (queryText: string, forceAI: boolean = true): Promise<string> => {
    const timestamp = getCurrentWIB();

    // Deteksi intent reservasi kamar -> buka form (data masuk ke Supabase room_bookings), sambil tetap biarkan AI asli menjawab
    const lower = String(queryText ?? '').toLowerCase();
    const isBookingIntent =
      /reservasi\s*kamar/.test(lower) ||
      (lower.includes('reservasi') && lower.includes('kamar')) ||
      lower.includes('pesan kamar') ||
      lower.includes('booking kamar');

    if (isBookingIntent) {
      setIsRoomBookingOpen(true);
    }

    // 1. Tambahkan Pesan Pasien/Pengguna
    const userMessage: ChatItem = {
      id: `usr-${Date.now()}`,
      sender: 'user',
      text: queryText,
      timestamp,
    };

    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);

    // Persist pesan pengguna ke sesi (tidak hilang saat refresh)
    if (sessionId) {
      void persistMessage(sessionId, userMessage);
    }

    // 2. Panggil API Live Google Gemini (Kunci API & Konfigurasi otomatis dari ENV / Sistem)
    setIsLoading(true);

    try {
      const historyForAPI = messages
        .filter((m) => !m.isError)
        .slice(-20)
        .map((m) => ({
          role: m.sender === 'user' ? ('user' as const) : ('model' as const),
          text: m.text,
        }));

      const combinedContext = systemContext + (uploadedDocumentText ? `\n\n[Dokumen Terlampir]\n${uploadedDocumentText}` : '');
      const aiText = await callGeminiLive({
        userQuery: queryText,
        chatHistory: historyForAPI,
        systemContext: combinedContext,
        forceAI,
      });

      const rec = recommendMedicines(`${queryText}\n${aiText}`, DEFAULT_PRODUCTS);
      const finalText = rec
        ? `${aiText}${formatRecommendationText(rec)}\n[[MED_REC]]${JSON.stringify({
            symptoms: rec.symptoms,
            note: rec.note,
            products: rec.products.map((p) => ({ id: p.id, name: p.name, slug: p.slug, category: p.category, description: p.description, price: p.price, stock: p.stock, image_url: p.image_url })),
          })}[[/MED_REC]]`
        : aiText;

      const aiMessage: ChatItem = {
        id: `ai-${Date.now()}`,
        sender: 'ai',
        text: finalText,
        timestamp: getCurrentWIB(),
      };

      setMessages((prev) => [...prev, aiMessage]);
      if (sessionId) {
        void persistMessage(sessionId, aiMessage);
      }
      return finalText;
    } catch (error: any) {
      console.error('AI API Call Error:', error);

      const errorMessage: ChatItem = {
        id: `ai-err-${Date.now()}`,
        sender: 'ai',
        text: `⚠️ **KENDALA SISTEM ASISTEN AI**: ${
          error?.message ||
          'Sistem AI sedang mengalami kendala jaringan atau server saat memproses pertanyaan Anda.'
        }\n\nUntuk informasi cepat dan layanan darurat, silakan langsung hubungi **Call Center RS Umbrella di (021) 8065-0000** atau **IGD 24 Jam di (021) 8065-9911**.`,
        timestamp: getCurrentWIB(),
        isError: true,
      };

      setMessages((prev) => [...prev, errorMessage]);
      if (sessionId) {
        void persistMessage(sessionId, errorMessage);
      }
      return errorMessage.text;
    } finally {
      setIsLoading(false);
    }
  };

  // Catat percakapan panggilan suara ke roomchat & Supabase agar memori tetap tersambung
  const handleRecordVoiceTurn = (userText: string, aiText: string) => {
    const now = Date.now();
    const userMsg: ChatItem = {
      id: `usr-voice-${now}`,
      sender: 'user',
      text: userText,
      timestamp: getCurrentWIB(),
    };
    const aiMsg: ChatItem = {
      id: `ai-voice-${now + 1}`,
      sender: 'ai',
      text: aiText,
      timestamp: getCurrentWIB(),
    };
    setMessages((prev) => [...prev, userMsg, aiMsg]);
    if (sessionId) {
      void persistMessage(sessionId, userMsg);
      void persistMessage(sessionId, aiMsg);
    }
  };

  // Buka Asisten AI dari Landing Page (dengan opsi kueri awal dari kartu kapabilitas)
  const handleLaunchAssistantFromLanding = (initialPrompt?: string, forceAI: boolean = true) => {
    setCurrentView('chatbot');
    if (initialPrompt) {
      setTimeout(() => {
        handleSendMessage(initialPrompt, forceAI);
      }, 100);
    }
  };

  // Jika pengguna berada di Landing Page
  if (currentView === 'landing') {
    return <LandingPage onLaunchAssistant={handleLaunchAssistantFromLanding} />;
  }

  // Jika pengguna berada di AI Chatbot Playground (Tampilan Bersih, Elegan, Siap Pakai)
  return (
    <div className="h-[100dvh] max-h-[100dvh] overflow-hidden bg-[#F8FAFC] text-[#0F172A] flex flex-col font-sans selection:bg-rose-100 selection:text-rose-900">
      
      {/* Header Bar Atas */}
      <PlaygroundHeader
        onOpenTutorial={() => setIsTutorialOpen(true)}
        onBackToHome={() => setCurrentView('landing')}
        messageCount={messages.length}
        onOpenAuth={(mode) => { setAuthMode(mode); setIsAuthOpen(true); }}
        referralLetter={referralLetter}
        onClearReferral={() => {
          clearReferralLetter();
          setReferralLetter(null);
        }}
      />

      {/* Area Chatbot Penuh (Tanpa sidebar pengaturan, user langsung pakai) */}
      <main className="flex-1 min-h-0 w-full flex flex-col overflow-hidden relative">
        <ChatPlayground
          messages={messages}
          isLoading={isLoading}
          onSendMessage={handleSendMessage}
          onRecordVoiceTurn={handleRecordVoiceTurn}
          onClearChat={handleClearChat}
          context={uploadedDocumentText ? `[Dokumen Terlampir]\n${uploadedDocumentText}` : ''}
          uploadedFileName={uploadedFileName}
          onFileUpload={(file, extractedText) => {
            setUploadedFileName(file.name);
            if (extractedText) {
              setUploadedDocumentText((prev) => (prev ? prev + '\n\n' + extractedText : extractedText));
              const parsed = parseReferralText(extractedText, file.name);
              setReferralLetter(parsed);
              saveReferralLetter(parsed);
            }
          }}
        />


      </main>

      {/* Modal Panduan Penggunaan */}
      <TutorialModal
        isOpen={isTutorialOpen}
        onClose={() => setIsTutorialOpen(false)}
      />

      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        initialMode={authMode}
      />

      <RoomBookingModal
        isOpen={isRoomBookingOpen}
        onClose={() => setIsRoomBookingOpen(false)}
      />

    </div>
  );
};

export default App;

