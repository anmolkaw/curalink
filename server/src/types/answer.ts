import { z } from 'zod';

import { recencyPreferenceSchema } from './queryUnderstanding';

export const rankingScoresSchema = z.object({
  lexical: z.number().min(0).max(1),
  diseaseMatch: z.number().min(0).max(1),
  recency: z.number().min(0).max(1),
  credibility: z.number().min(0).max(1),
  intent: z.number().min(0).max(1),
  final: z.number().min(0).max(1),
});

export const sourcePublicationLabelSchema = z.string().regex(/^P\d+$/);
export const sourceTrialLabelSchema = z.string().regex(/^T\d+$/);
export const sourceLabelSchema = z.union([sourcePublicationLabelSchema, sourceTrialLabelSchema]);

export const selectedPublicationSourceSchema = z.object({
  citationLabel: sourcePublicationLabelSchema,
  id: z.string().min(1),
  title: z.string().min(1),
  authors: z.array(z.string().min(1)),
  year: z.number().int().optional(),
  source: z.string().min(1),
  url: z.string().url().optional(),
  rawSnippet: z.string().min(1).optional(),
  scores: rankingScoresSchema,
});

export const selectedTrialSourceSchema = z.object({
  citationLabel: sourceTrialLabelSchema,
  id: z.string().min(1),
  title: z.string().min(1),
  status: z.string().min(1).optional(),
  source: z.string().min(1),
  url: z.string().url().optional(),
  rawSnippet: z.string().min(1).optional(),
  scores: rankingScoresSchema,
});

export const finalAnswerSchema = z.object({
  conditionOverview: z.string().min(1),
  researchInsights: z.array(
    z.object({
      claim: z.string().min(1),
      supportingSourceIds: z.array(sourceLabelSchema).min(1),
    }),
  ),
  clinicalTrials: z.array(
    z.object({
      trialId: sourceTrialLabelSchema,
      whyRelevant: z.string().min(1),
    }),
  ),
  personalizedNotes: z.array(z.string().min(1)),
  safetyNote: z.string().min(1),
  limitations: z.array(z.string().min(1)),
});

export const synthesisEvidencePublicationSchema = z.object({
  citationLabel: sourcePublicationLabelSchema,
  title: z.string().min(1),
  source: z.string().min(1),
  year: z.number().int().optional(),
  url: z.string().url().optional(),
  authors: z.array(z.string().min(1)),
  rawSnippet: z.string().min(1).optional(),
});

export const synthesisEvidenceTrialSchema = z.object({
  citationLabel: sourceTrialLabelSchema,
  title: z.string().min(1),
  status: z.string().min(1).optional(),
  source: z.string().min(1),
  url: z.string().url().optional(),
  rawSnippet: z.string().min(1).optional(),
});

export const synthesisEvidenceInputSchema = z.object({
  resolvedStandaloneQuestion: z.string().min(1),
  normalizedDisease: z.string().min(1).nullable(),
  intent: z.string().min(1),
  topic: z.string().min(1).nullable(),
  recencyPreference: recencyPreferenceSchema,
  publications: z.array(synthesisEvidencePublicationSchema),
  trials: z.array(synthesisEvidenceTrialSchema),
});

export type RankingScores = z.infer<typeof rankingScoresSchema>;
export type SelectedPublicationSource = z.infer<typeof selectedPublicationSourceSchema>;
export type SelectedTrialSource = z.infer<typeof selectedTrialSourceSchema>;
export type FinalAnswer = z.infer<typeof finalAnswerSchema>;
export type SynthesisEvidenceInput = z.infer<typeof synthesisEvidenceInputSchema>;
