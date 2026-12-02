import { ChatMessage } from '../types';
import { callOpenRouter } from './openRouterService';

export const getCurrentWIB = (): string => {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes} WIB`;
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
