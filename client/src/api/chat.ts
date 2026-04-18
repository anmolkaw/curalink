import { httpClient } from './http';
import type { ChatMessage, ChatSession, FinalChatResponse, StructuredInput } from '../types/chat';

export interface StartSessionRequest {
  patientName?: string;
  diseaseContext?: string;
  location?: string;
  activeTopics?: string[];
}

export interface StartSessionResponse {
  session: ChatSession;
}

export interface SendMessageRequest {
  sessionId: string;
  content: string;
  structuredInput?: StructuredInput;
}

export interface HistoryResponse {
  sessionId: string;
  count: number;
  messages: ChatMessage[];
}

export const startChatSession = async (
  payload: StartSessionRequest,
): Promise<StartSessionResponse> => {
  const response = await httpClient.post<StartSessionResponse>('/chat/start', payload);
  return response.data;
};

export const sendChatMessage = async (
  payload: SendMessageRequest,
): Promise<FinalChatResponse> => {
  const response = await httpClient.post<FinalChatResponse>('/chat/message', payload);
  return response.data;
};

export const fetchChatHistory = async (sessionId: string): Promise<HistoryResponse> => {
  const response = await httpClient.get<HistoryResponse>(`/chat/${sessionId}/history`);
  return response.data;
};
