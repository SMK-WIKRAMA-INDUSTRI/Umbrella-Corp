import { getUserTimeZone } from './chatEngine';

export interface OpenRouterCallOptions {
  userQuery: string;
  chatHistory?: Array<{ role: 'user' | 'model' | 'assistant'; text: string }>;
  context?: string;
  voiceMode?: boolean;
}

export async function callOpenRouter({
  userQuery,
  chatHistory = [],
  context = '',
  voiceMode = false,
}: OpenRouterCallOptions): Promise<string> {
  const trimmedQuery = userQuery.trim();
  if (!trimmedQuery) {
    throw new Error('Pertanyaan tidak boleh kosong.');
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 35000);

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userQuery: trimmedQuery,
        context,
        voiceMode,
        forceAI: true,
        timeZone: getUserTimeZone(),
        chatHistory: chatHistory.slice(-20).map((message) => ({
          role: message.role === 'model' || message.role === 'assistant' ? 'assistant' : 'user',
          text: message.text,
        })),
      }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (typeof data?.message === 'string' && data.message.trim()) {
        throw new Error(data.message.trim());
      }
      if (response.status === 400) {
        throw new Error('Silakan isi pertanyaan Anda terlebih dahulu.');
      }
      if (response.status === 503) {
        throw new Error('Asisten Umbrella belum tersedia saat ini. Silakan coba kembali beberapa saat lagi.');
      }
      if (response.status === 504) {
        throw new Error('Asisten Umbrella membutuhkan waktu lebih lama untuk menyiapkan jawaban. Silakan coba kembali.');
      }
      throw new Error('Maaf, Asisten Umbrella sedang mengalami kendala. Silakan coba kembali beberapa saat lagi.');
    }

    if (typeof data.reply !== 'string' || !data.reply.trim()) {
      throw new Error('Maaf, Asisten Umbrella belum dapat menyiapkan jawaban. Silakan coba kembali.');
    }

    return data.reply.trim();
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('Asisten Umbrella membutuhkan waktu lebih lama untuk menyiapkan jawaban. Silakan coba kembali.');
    }
    if (error instanceof TypeError) {
      throw new Error('Asisten Umbrella tidak dapat dihubungi saat ini. Silakan coba kembali beberapa saat lagi.');
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

export interface OpenRouterStreamOptions extends OpenRouterCallOptions {
  onSentence?: (sentence: string) => void;
  onPartial?: (partialText: string) => void;
}

function stripVoiceArtifacts(raw: string): string {
  return String(raw || '')
    .replace(/\*\s*\([^)]*\)\s*\*?/g, ' ')
    .replace(
      /\([^)]*\b(?:nada|suara|jeda|senyum|tersenyum|hangat|intonasi|menunggu|responsif|pause|tone|lembut|pelan|tertawa|menghela)\b[^)]*\)/gi,
      ' ',
    )
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(
      /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{2300}-\u{23FF}\u{FE00}-\u{FE0F}\u{1F1E6}-\u{1F1FF}]/gu,
      ' ',
    )
    .replace(/\*/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^\s*["'“”‘’]+|["'“”‘’]+\s*$/g, '')
    .trim();
}

export async function callOpenRouterStream({
  userQuery,
  chatHistory = [],
  context = '',
  voiceMode = true,
  onSentence,
  onPartial,
}: OpenRouterStreamOptions): Promise<string> {
  const trimmedQuery = userQuery.trim();
  if (!trimmedQuery) {
    throw new Error('Pertanyaan tidak boleh kosong.');
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 35000);

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userQuery: trimmedQuery,
        context,
        voiceMode,
        forceAI: true,
        stream: true,
        timeZone: getUserTimeZone(),
        chatHistory: chatHistory.slice(-20).map((message) => ({
          role: message.role === 'model' || message.role === 'assistant' ? 'assistant' : 'user',
          text: message.text,
        })),
      }),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(
        typeof data?.message === 'string' && data.message.trim()
          ? data.message.trim()
          : `Layanan AI gagal merespons (HTTP ${response.status}).`,
      );
    }

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('text/event-stream') || !response.body) {
      const data = await response.json();
      const reply = stripVoiceArtifacts(String(data.reply || ''));
      if (reply) onSentence?.(reply);
      return reply;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let sseBuffer = '';
    let pendingText = '';
    let fullText = '';
    let finalCleanReply = '';
    let emittedLength = 0;

    const flushSentences = (forceAll = false) => {
      // Jangan potong di dalam kurung yang belum tertutup agar catatan nada tetap bersih
      if (!forceAll && /\([^)]*$/.test(pendingText)) return;

      while (true) {
        const match = pendingText.match(/^([\s\S]*?[.!?])(?:\s+|$)/);
        if (!match) break;
        const candidate = match[1];
        // Hindari memotong di singkatan bertitik seperti "dr.", "Sp.A.", "Lt.", "No.", "Rp." atau potongan sangat pendek
        const endsWithAbbrev = /\b(?:dr|Dr|Sp|Lt|No|Rp|Jl|Ny|Tn|Ibu|Bpk|Mr|Mrs|[A-Z])\.$/i.test(
          candidate.trim(),
        );
        if (!forceAll && (endsWithAbbrev || candidate.trim().length < 18)) {
          // Cari titik/tanda seru/tanya berikutnya
          const nextIdx = pendingText.indexOf(candidate) + match[0].length;
          const restMatch = pendingText.slice(nextIdx).match(/^([\s\S]*?[.!?])(?:\s+|$)/);
          if (!restMatch) break;
          const combined = pendingText.slice(0, nextIdx + restMatch[0].length);
          pendingText = pendingText.slice(combined.length);
          const clean = stripVoiceArtifacts(combined);
          if (clean && clean.length >= 2) {
            emittedLength += clean.length;
            onSentence?.(clean);
          }
          continue;
        }
        pendingText = pendingText.slice(match[0].length);
        const clean = stripVoiceArtifacts(candidate);
        if (clean && clean.length >= 2) {
          emittedLength += clean.length;
          onSentence?.(clean);
        }
      }

      if (forceAll && pendingText.trim()) {
        const clean = stripVoiceArtifacts(pendingText);
        pendingText = '';
        if (clean && clean.length >= 2) {
          emittedLength += clean.length;
          onSentence?.(clean);
        }
      }
    };

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      sseBuffer += decoder.decode(value, { stream: true });
      const lines = sseBuffer.split('\n');
      sseBuffer = lines.pop() || '';

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith('data:')) continue;
        const payloadStr = line.slice(5).trim();
        if (!payloadStr || payloadStr === '[DONE]') continue;

        const evt = JSON.parse(payloadStr);
        if (evt.error) {
          throw new Error(evt.error);
        }
        if (typeof evt.delta === 'string') {
          fullText += evt.delta;
          pendingText += evt.delta;
          onPartial?.(stripVoiceArtifacts(fullText));
          flushSentences(false);
        }
        if (evt.done) {
          finalCleanReply = stripVoiceArtifacts(String(evt.reply || fullText));
        }
      }
    }

    flushSentences(true);
    const result = finalCleanReply || stripVoiceArtifacts(fullText);
    if (!result) {
      throw new Error('Maaf, Asisten Umbrella belum dapat menyiapkan jawaban.');
    }
    if (emittedLength === 0) {
      onSentence?.(result);
    }
    return result;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('Asisten Umbrella membutuhkan waktu lebih lama untuk menyiapkan jawaban.');
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

