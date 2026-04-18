import { createHash } from 'crypto';

import { env } from '../../config/env';
import { logger } from '../../lib/logger';
import { RetrievalCacheModel } from '../../models/RetrievalCache';
import type {
  NormalizedPublication,
  NormalizedTrial,
  RetrievalResult,
  RetrievalSource,
  RetrievalSourceError,
} from '../../types/retrieval';
import { retrievalResultSchema } from '../../types/retrieval';
import { AppError } from '../../utils/AppError';
import { fetchClinicalTrials } from './clinicalTrials.service';
import { fetchOpenAlexPublications } from './openalex.service';
import { fetchPubMedPublications } from './pubmed.service';

const MAX_LIMIT_PER_SOURCE = 25;

export interface RetrieveOptions {
  limitPerSource?: number;
  bypassCache?: boolean;
}

const normalizeQuery = (query: string): string => query.trim().replace(/\s+/g, ' ');

const getQueryHash = (query: string): string =>
  createHash('sha256').update(query.toLowerCase()).digest('hex');

const toSourceError = (source: RetrievalSource, reason: unknown): RetrievalSourceError => ({
  source,
  message: reason instanceof Error ? reason.message : 'Unknown retrieval error',
});

const clampLimit = (limitPerSource: number | undefined): number => {
  if (typeof limitPerSource !== 'number') {
    return env.RETRIEVAL_LIMIT_PER_SOURCE;
  }

  return Math.max(1, Math.min(MAX_LIMIT_PER_SOURCE, limitPerSource));
};

const parseCachedResult = (value: unknown): RetrievalResult | null => {
  const parsed = retrievalResultSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
};

const persistRetrievalCache = async (
  queryHash: string,
  rawQuery: string,
  result: RetrievalResult,
): Promise<void> => {
  try {
    const expiresAt = new Date(Date.now() + env.RETRIEVAL_CACHE_TTL_MINUTES * 60_000);

    await RetrievalCacheModel.findOneAndUpdate(
      { queryHash },
      {
        queryHash,
        rawQuery,
        expandedQueries: [rawQuery],
        normalizedResults: result,
        sourceBreakdown: result.meta.sourceBreakdown,
        expiresAt,
      },
      {
        upsert: true,
        setDefaultsOnInsert: true,
      },
    );
  } catch (error) {
    logger.warn('Failed to persist retrieval cache', {
      queryHash,
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

export const retrieveFromAllSources = async (
  query: string,
  options: RetrieveOptions = {},
): Promise<RetrievalResult> => {
  const normalizedQuery = normalizeQuery(query);

  if (!normalizedQuery) {
    throw new AppError('A non-empty query string is required', 400);
  }

  const limit = clampLimit(options.limitPerSource);
  const queryHash = getQueryHash(normalizedQuery);

  if (!options.bypassCache) {
    const cached = await RetrievalCacheModel.findOne({
      queryHash,
      $or: [{ expiresAt: { $exists: false } }, { expiresAt: null }, { expiresAt: { $gt: new Date() } }],
    }).lean();

    const cachedResult = parseCachedResult(cached?.normalizedResults);

    if (cachedResult) {
      return retrievalResultSchema.parse({
        ...cachedResult,
        meta: {
          ...cachedResult.meta,
          requestedAt: new Date().toISOString(),
          durationMs: 0,
          cacheHit: true,
        },
      });
    }
  }

  const startedAt = Date.now();

  const [openAlexResult, pubMedResult, clinicalTrialsResult] = await Promise.allSettled([
    fetchOpenAlexPublications(normalizedQuery, limit),
    fetchPubMedPublications(normalizedQuery, limit),
    fetchClinicalTrials(normalizedQuery, limit),
  ]);

  let openAlexPublications: NormalizedPublication[] = [];
  let pubMedPublications: NormalizedPublication[] = [];
  let clinicalTrials: NormalizedTrial[] = [];
  const sourceErrors: RetrievalSourceError[] = [];

  if (openAlexResult.status === 'fulfilled') {
    openAlexPublications = openAlexResult.value;
  } else {
    sourceErrors.push(toSourceError('openalex', openAlexResult.reason));
  }

  if (pubMedResult.status === 'fulfilled') {
    pubMedPublications = pubMedResult.value;
  } else {
    sourceErrors.push(toSourceError('pubmed', pubMedResult.reason));
  }

  if (clinicalTrialsResult.status === 'fulfilled') {
    clinicalTrials = clinicalTrialsResult.value;
  } else {
    sourceErrors.push(toSourceError('clinicalTrials', clinicalTrialsResult.reason));
  }

  const publications = [...openAlexPublications, ...pubMedPublications];

  const retrievalResult = retrievalResultSchema.parse({
    query: normalizedQuery,
    publications,
    trials: clinicalTrials,
    meta: {
      requestedAt: new Date().toISOString(),
      durationMs: Date.now() - startedAt,
      sourceBreakdown: {
        openalex: openAlexPublications.length,
        pubmed: pubMedPublications.length,
        clinicalTrials: clinicalTrials.length,
      },
      totalPublications: publications.length,
      totalTrials: clinicalTrials.length,
      cacheHit: false,
      sourceErrors,
    },
  });

  void persistRetrievalCache(queryHash, normalizedQuery, retrievalResult);

  return retrievalResult;
};
