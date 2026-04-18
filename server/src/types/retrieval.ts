import { z } from 'zod';

export const publicationSourceSchema = z.enum(['openalex', 'pubmed']);
export const trialSourceSchema = z.literal('clinicalTrials');
export const retrievalSourceSchema = z.enum(['openalex', 'pubmed', 'clinicalTrials']);

export const normalizedPublicationSchema = z.object({
  source: publicationSourceSchema,
  sourceId: z.string().min(1),
  title: z.string().min(1),
  abstract: z.string().min(1).optional(),
  url: z.string().url().optional(),
  doi: z.string().min(1).optional(),
  journal: z.string().min(1).optional(),
  publicationDate: z.string().min(1).optional(),
  year: z.number().int().optional(),
  authors: z.array(z.string().min(1)),
  citationCount: z.number().int().nonnegative().optional(),
});

export const normalizedTrialSchema = z.object({
  source: trialSourceSchema,
  sourceId: z.string().min(1),
  nctId: z.string().min(1).optional(),
  title: z.string().min(1),
  status: z.string().min(1).optional(),
  conditions: z.array(z.string().min(1)),
  interventions: z.array(z.string().min(1)),
  locations: z.array(z.string().min(1)),
  phase: z.string().min(1).optional(),
  studyType: z.string().min(1).optional(),
  startDate: z.string().min(1).optional(),
  completionDate: z.string().min(1).optional(),
  url: z.string().url().optional(),
});

export const retrievalSourceErrorSchema = z.object({
  source: retrievalSourceSchema,
  message: z.string().min(1),
});

export const retrievalResultSchema = z.object({
  query: z.string().min(1),
  publications: z.array(normalizedPublicationSchema),
  trials: z.array(normalizedTrialSchema),
  meta: z.object({
    requestedAt: z.string().min(1),
    durationMs: z.number().int().nonnegative(),
    sourceBreakdown: z.object({
      openalex: z.number().int().nonnegative(),
      pubmed: z.number().int().nonnegative(),
      clinicalTrials: z.number().int().nonnegative(),
    }),
    totalPublications: z.number().int().nonnegative(),
    totalTrials: z.number().int().nonnegative(),
    cacheHit: z.boolean(),
    sourceErrors: z.array(retrievalSourceErrorSchema),
  }),
});

export type NormalizedPublication = z.infer<typeof normalizedPublicationSchema>;
export type NormalizedTrial = z.infer<typeof normalizedTrialSchema>;
export type RetrievalSource = z.infer<typeof retrievalSourceSchema>;
export type RetrievalSourceError = z.infer<typeof retrievalSourceErrorSchema>;
export type RetrievalResult = z.infer<typeof retrievalResultSchema>;
