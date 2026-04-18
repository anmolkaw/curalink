import { z } from 'zod';

export const recencyPreferenceSchema = z.enum(['high', 'medium', 'low']);

export const queryExpansionResultSchema = z.object({
  normalizedDisease: z.string().min(1).nullable(),
  intent: z.string().min(1),
  topic: z.string().min(1).nullable(),
  needsPublications: z.boolean(),
  needsTrials: z.boolean(),
  recencyPreference: recencyPreferenceSchema,
  expandedQueries: z.array(z.string().min(1)).min(3).max(8),
});

export const queryIntentResultSchema = queryExpansionResultSchema.omit({
  expandedQueries: true,
});

export const followUpResolutionResultSchema = z.object({
  resolvedStandaloneQuestion: z.string().min(1),
  carryForwardDisease: z.string().min(1).nullable(),
  carryForwardLocation: z.string().min(1).nullable(),
  needsFreshRetrieval: z.boolean(),
});

export type RecencyPreference = z.infer<typeof recencyPreferenceSchema>;
export type QueryExpansionResult = z.infer<typeof queryExpansionResultSchema>;
export type QueryIntentResult = z.infer<typeof queryIntentResultSchema>;
export type FollowUpResolutionResult = z.infer<typeof followUpResolutionResultSchema>;
