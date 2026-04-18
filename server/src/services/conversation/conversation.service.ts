import { randomUUID } from 'crypto';

import { ChatSessionModel } from '../../models/ChatSession';
import { MessageModel } from '../../models/Message';
import type { RetrievalSummary, StructuredInput } from '../../types/chat';
import { AppError } from '../../utils/AppError';

interface CreateSessionInput {
  patientName?: string;
  diseaseContext?: string;
  location?: string;
  activeTopics?: string[];
}

interface StoreMessageInput {
  sessionId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  structuredInput?: StructuredInput;
  retrievalSummary?: RetrievalSummary;
  answerPayload?: Record<string, unknown>;
}

interface UpdateSessionContextInput {
  diseaseContext?: string | null;
  location?: string | null;
  activeTopic?: string | null;
}

export const createSession = async (input: CreateSessionInput) => {
  const sessionId = randomUUID();

  const session = await ChatSessionModel.create({
    sessionId,
    patientName: input.patientName,
    diseaseContext: input.diseaseContext,
    location: input.location,
    activeTopics: input.activeTopics ?? [],
  });

  return session.toObject();
};

export const ensureSessionExists = async (sessionId: string): Promise<void> => {
  const session = await ChatSessionModel.exists({ sessionId });

  if (!session) {
    throw new AppError('Chat session not found', 404, { sessionId });
  }
};

export const getSessionById = async (sessionId: string) => {
  return ChatSessionModel.findOne({ sessionId }).lean();
};

export const getSessionByIdOrThrow = async (sessionId: string) => {
  const session = await getSessionById(sessionId);

  if (!session) {
    throw new AppError('Chat session not found', 404, { sessionId });
  }

  return session;
};

export const storeMessage = async (input: StoreMessageInput) => {
  const message = await MessageModel.create({
    sessionId: input.sessionId,
    role: input.role,
    content: input.content,
    structuredInput: input.structuredInput,
    retrievalSummary: input.retrievalSummary,
    answerPayload: input.answerPayload,
  });

  return message.toObject();
};

export const createPlaceholderAssistantReply = async (sessionId: string, query: string) => {
  const content = `Placeholder response: saved your question \"${query}\". Retrieval and AI answer generation will be added in a later phase.`;

  return storeMessage({
    sessionId,
    role: 'assistant',
    content,
  });
};

export const getSessionHistory = async (sessionId: string) => {
  return MessageModel.find({ sessionId }).sort({ createdAt: 1 }).lean();
};

export const getRecentSessionMessages = async (sessionId: string, limit = 8) => {
  return MessageModel.find({ sessionId }).sort({ createdAt: -1 }).limit(limit).lean();
};

export const updateSessionContext = async (
  sessionId: string,
  input: UpdateSessionContextInput,
): Promise<void> => {
  const diseaseContext = input.diseaseContext?.trim();
  const location = input.location?.trim();
  const activeTopic = input.activeTopic?.trim();

  const update: Record<string, unknown> = {};
  const set: Record<string, unknown> = {};

  if (diseaseContext) {
    set.diseaseContext = diseaseContext;
  }

  if (location) {
    set.location = location;
  }

  if (Object.keys(set).length > 0) {
    update.$set = set;
  }

  if (activeTopic) {
    update.$addToSet = { activeTopics: activeTopic };
  }

  if (Object.keys(update).length === 0) {
    return;
  }

  await ChatSessionModel.findOneAndUpdate({ sessionId }, update, { new: false });
};
