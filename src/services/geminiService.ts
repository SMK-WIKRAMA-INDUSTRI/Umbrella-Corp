import hospitalAssistantPrompt from '../data/hospitalAssistantPrompt.json';
import { getUserTimeZone } from './chatEngine';

// Konfigurasi Klien & Kompatibilitas
export const DEFAULT_DEEPSEEK_MODEL = 'deepseek-chat';
export const DEFAULT_OPENROUTER_MODEL = 'deepseek/deepseek-chat';
export const DEFAULT_GEMINI_MODEL = 'deepseek-chat';

export const DEFAULT_HOSPITAL_CONTEXT = hospitalAssistantPrompt.systemPrompt.join('\n');

export interface GeminiCallOptions {
  userQuery: string;
  chatHistory?: Array<{ role: 'user' | 'model' | 'assistant'; text: string }>;
  apiKey?: string;
  model?: string;
  systemContext?: string;
  voiceMode?: boolean;
  forceAI?: boolean;
}

/**
 * Panggilan Utama: Melalui Secure Backend Proxy (/api/chat)
 * 100% Real AI tanpa output dummy / cache statis.
 */
export async function callOpenRouterLive({
  userQuery,
  chatHistory = [],
  apiKey = '',
  systemContext = DEFAULT_HOSPITAL_CONTEXT,
  voiceMode = false,
}: GeminiCallOptions): Promise<string> {
  const trimmedQuery = String(userQuery ?? '').trim();
  if (!trimmedQuery) {
    throw new Error('Pertanyaan tidak boleh kosong.');
  }

  // Ekstrak dokumen terlampir jika ada agar ikut dikirim ke backend AI
  const docMarker = '[Dokumen Terlampir]';
  const docIdx = systemContext.indexOf(docMarker);
  const extraContext = docIdx >= 0 ? systemContext.slice(docIdx).trim() : '';

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 35000);

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        userQuery: trimmedQuery,
        context: extraContext,
        voiceMode,
        forceAI: true,
        timeZone: getUserTimeZone(),
        apiKey: (apiKey || '').trim() || undefined,
        chatHistory: chatHistory.slice(-20).map((msg) => ({
          role: msg.role === 'model' || msg.role === 'assistant' ? 'assistant' : 'user',
          text: msg.text,
        })),
      }),
    });

    const data = await response.json().catch(() => ({}));

    if (response.status === 429) {
      throw new Error(
        data?.message ||
          'Batas frekuensi pertanyaan tercapai. Mohon tunggu sejenak sebelum mengirim pertanyaan berikutnya.',
      );
    }

    if (!response.ok) {
      throw new Error(
        data?.message ||
          `Layanan AI gagal merespons (HTTP ${response.status}). Pastikan server backend berjalan.`,
      );
    }

    if (typeof data.reply !== 'string' || !data.reply.trim()) {
      throw new Error('Layanan AI tidak mengembalikan jawaban yang valid.');
    }

    return data.reply.trim();
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('Permintaan ke Asisten AI melebihi batas waktu. Silakan coba lagi.');
    }
    if (error instanceof TypeError) {
      throw new Error(
        'Server AI (/api/chat) tidak dapat dihubungi. Pastikan backend server berjalan.',
      );
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

// Alias fungsi untuk kompatibilitas
export const callGeminiLive = callOpenRouterLive;

export async function callGeminiAPI(
  userQuery: string,
  chatHistory: Array<{ role: 'user' | 'model'; text: string }> = [],
  apiKey: string = ''
) {
  const text = await callOpenRouterLive({ userQuery, chatHistory, apiKey });
  return {
    text,
    isEmergency:
      text.toLowerCase().includes('119') ||
      text.toLowerCase().includes('darurat') ||
      text.toLowerCase().includes('igd') ||
      text.toLowerCase().includes('hotline'),
  };
}
