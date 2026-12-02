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
        chatHistory: chatHistory.slice(-6).map((message) => ({
          role: message.role === 'model' || message.role === 'assistant' ? 'assistant' : 'user',
          text: message.text,
        })),
      }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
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
