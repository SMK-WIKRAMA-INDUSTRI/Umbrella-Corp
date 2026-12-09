import { ChatMessage } from '../types';
import { callOpenRouter } from './openRouterService';

const INDONESIAN_TZ_MAP: Record<string, string> = {
  'Asia/Jakarta': 'WIB',
  'Asia/Pontianak': 'WIB',
  'Asia/Makassar': 'WITA',
  'Asia/Ujung_Pandang': 'WITA',
  'Asia/Jayapura': 'WIT',
};

export const getUserTimeZone = (): string => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta';
  } catch {
    return 'Asia/Jakarta';
  }
};

export const getTimeZoneLabel = (timeZone = getUserTimeZone()): string => {
  if (INDONESIAN_TZ_MAP[timeZone]) {
    return INDONESIAN_TZ_MAP[timeZone];
  }
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'short',
    }).formatToParts(new Date());
    return parts.find((p) => p.type === 'timeZoneName')?.value || 'WIB';
  } catch {
    return 'WIB';
  }
};

export const getIndonesianGreetingForNow = (timeZone = getUserTimeZone()): string => {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date());
    const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? new Date().getHours()) % 24;
    if (hour >= 4 && hour < 11) return 'Selamat pagi';
    if (hour >= 11 && hour < 15) return 'Selamat siang';
    if (hour >= 15 && hour < 18) return 'Selamat sore';
    return 'Selamat malam';
  } catch {
    const hour = new Date().getHours();
    if (hour >= 4 && hour < 11) return 'Selamat pagi';
    if (hour >= 11 && hour < 15) return 'Selamat siang';
    if (hour >= 15 && hour < 18) return 'Selamat sore';
    return 'Selamat malam';
  }
};

export const getCurrentWIB = (): string => {
  const timeZone = getUserTimeZone();
  const label = getTimeZoneLabel(timeZone);
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date());
    const hours = String(Number(parts.find((p) => p.type === 'hour')?.value ?? 0) % 24).padStart(2, '0');
    const minutes = String(parts.find((p) => p.type === 'minute')?.value ?? '00').padStart(2, '0');
    return `${hours}:${minutes} ${label}`;
  } catch {
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes} ${label}`;
  }
};

export const stripMarkdown = (text: any): string => {
  return String(text ?? '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s*/gm, '')
    .replace(/^\*\s+/gm, '- ')
    .replace(/\*\*\*(.*?)\*\*\*/g, '$1')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/___(.*?)___/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/_(.*?)_/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim();
};

export async function generateAIResponse(
  userText: string,
  chatHistory: ChatMessage[] = [],
): Promise<ChatMessage> {
  const timestamp = getCurrentWIB();
  const formattedHistory = chatHistory.map((message) => ({
    role: message.sender === 'user' ? ('user' as const) : ('model' as const),
    text: message.text,
  }));

  try {
    return {
      id: `msg-${Date.now()}`,
      sender: 'ai',
      senderName: 'Umbrella AI Assistant',
      timestamp,
      text: await callOpenRouter({ userQuery: userText, chatHistory: formattedHistory }),
    };
  } catch (error) {
    console.error('OpenRouter API error:', error);
    return {
      id: `msg-error-${Date.now()}`,
      sender: 'ai',
      senderName: 'Umbrella AI Assistant (Kendala Sistem)',
      timestamp,
      isError: true,
      text: error instanceof Error ? error.message : 'Maaf, Asisten Umbrella sedang mengalami kendala. Silakan coba kembali.',
    };
  }
}
