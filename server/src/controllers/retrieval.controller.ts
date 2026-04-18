import type { Request, Response } from 'express';
import { z } from 'zod';

import { retrieveFromAllSources } from '../services/retrieval/retrieval.orchestrator';
import { asyncHandler } from '../utils/asyncHandler';

const retrievalDebugSchema = z.object({
  query: z.string().trim().min(1),
  limitPerSource: z.number().int().min(1).max(25).optional(),
  bypassCache: z.boolean().optional(),
});

export const debugRetrieval = asyncHandler(async (req: Request, res: Response) => {
  const payload = retrievalDebugSchema.parse(req.body ?? {});

  const result = await retrieveFromAllSources(payload.query, {
    limitPerSource: payload.limitPerSource,
    bypassCache: payload.bypassCache,
  });

  res.status(200).json(result);
});
