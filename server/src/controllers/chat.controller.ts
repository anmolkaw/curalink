import type { Request, Response } from 'express';
import { z } from 'zod';

import { asyncHandler } from '../utils/asyncHandler';
import {
  createSession,
  ensureSessionExists,
  getSessionHistory,
} from '../services/conversation/conversation.service';
import { processChatMessage } from '../services/conversation/chatMessageWorkflow.service';

const startSessionSchema = z
  .object({
    patientName: z.string().trim().min(1).optional(),
    diseaseContext: z.string().trim().min(1).optional(),
    location: z.string().trim().min(1).optional(),
    activeTopics: z.array(z.string().trim().min(1)).optional(),
  })
  .default({});

const sendMessageSchema = z.object({
  sessionId: z.string().trim().min(1),
  content: z.string().trim().min(1),
  structuredInput: z
    .object({
      disease: z.string().trim().min(1).optional(),
      additionalQuery: z.string().trim().min(1).optional(),
      location: z.string().trim().min(1).optional(),
    })
    .optional(),
});

const historyParamsSchema = z.object({
  sessionId: z.string().trim().min(1),
});

export const startChatSession = asyncHandler(async (req: Request, res: Response) => {
  const payload = startSessionSchema.parse(req.body ?? {});

  const session = await createSession(payload);

  res.status(201).json({ session });
});

export const sendChatMessage = asyncHandler(async (req: Request, res: Response) => {
  const payload = sendMessageSchema.parse(req.body);

  const responsePayload = await processChatMessage({
    sessionId: payload.sessionId,
    content: payload.content,
    structuredInput: payload.structuredInput,
  });

  res.status(200).json(responsePayload);
});

export const getChatHistory = asyncHandler(async (req: Request, res: Response) => {
  const { sessionId } = historyParamsSchema.parse(req.params);

  await ensureSessionExists(sessionId);
  const messages = await getSessionHistory(sessionId);

  res.status(200).json({
    sessionId,
    count: messages.length,
    messages,
  });
});
