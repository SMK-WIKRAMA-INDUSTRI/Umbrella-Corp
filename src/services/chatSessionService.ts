import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { ChatItem } from '../components/ChatPlayground';

const SESSION_ID_KEY = 'umbrella_chat_session_id';

export async function getOrCreateCurrentSession(userId?: string | null): Promise<string> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase belum dikonfigurasi untuk menyimpan sesi percakapan.');
  }

  const stored = localStorage.getItem(SESSION_ID_KEY);
  if (stored && !stored.startsWith('local_')) {
    const { data } = await supabase
      .from('chat_sessions')
      .select('id')
      .eq('id', stored)
      .maybeSingle();
    if (data?.id) return stored;
  }

  const { data, error } = await supabase
    .from('chat_sessions')
    .insert({ user_id: userId ?? null, title: 'Percakapan Baru' })
    .select('id')
    .single();

  if (error || !data?.id) {
    throw new Error(error?.message || 'Gagal membuat sesi chat di Supabase.');
  }

  localStorage.setItem(SESSION_ID_KEY, data.id);
  return data.id;
}

export async function fetchSessionMessages(sessionId: string): Promise<ChatItem[]> {
  if (!isSupabaseConfigured) {
    return [];
  }

  const { data, error } = await supabase
    .from('chat_messages')
    .select('id, sender, text, timestamp, is_error')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: true });

  if (error) {
    console.error('Gagal memuat pesan sesi:', error.message);
    return [];
  }

  return (data || []).map((row: any) => ({
    id: row.id,
    sender: row.sender,
    text: row.text,
    timestamp: row.timestamp ?? '',
    isError: !!row.is_error,
  }));
}

export async function persistMessage(sessionId: string, msg: ChatItem): Promise<void> {
  if (!isSupabaseConfigured) return;

  msg.text = String(msg.text ?? '') as any;
  const { error } = await supabase.from('chat_messages').upsert({
    id: msg.id,
    session_id: sessionId,
    sender: msg.sender,
    text: String(msg.text ?? ''),
    timestamp: msg.timestamp,
    is_error: !!msg.isError,
  });
  if (error) console.error('Gagal menyimpan pesan:', error.message);

  await supabase
    .from('chat_sessions')
    .update({ updated_at: new Date().toISOString() })
    .eq('id', sessionId);
}

export async function startNewSession(userId?: string | null): Promise<string> {
  localStorage.removeItem(SESSION_ID_KEY);
  return getOrCreateCurrentSession(userId ?? null);
}
