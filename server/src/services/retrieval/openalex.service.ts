import { z } from 'zod';

import type { NormalizedPublication } from '../../types/retrieval';
import { extractYear, safeUrl, sanitizeText, uniqueStrings } from './helpers';
import { fetchJson } from './http';

const OPENALEX_WORKS_ENDPOINT = 'https://api.openalex.org/works';

const openAlexWorkSchema = z.object({
  id: z.string().optional(),
  display_name: z.string().optional(),
  title: z.string().optional(),
  publication_year: z.number().int().nullable().optional(),
  publication_date: z.string().nullable().optional(),
  cited_by_count: z.number().int().nullable().optional(),
  doi: z.string().nullable().optional(),
  abstract_inverted_index: z.record(z.array(z.number().int().nonnegative())).nullable().optional(),
  authorships: z
    .array(
      z.object({
        author: z
          .object({
            display_name: z.string().optional(),
          })
          .optional(),
      }),
    )
    .optional(),
  primary_location: z
    .object({
      landing_page_url: z.string().nullable().optional(),
      source: z
        .object({
          display_name: z.string().nullable().optional(),
        })
        .optional(),
    })
    .nullable()
    .optional(),
});

const openAlexResponseSchema = z.object({
  results: z.array(z.unknown()).default([]),
});

const openAlexIdToSourceId = (id: string | undefined): string | undefined => {
  if (!id) {
    return undefined;
  }

  const parts = id.split('/').filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1] : undefined;
};

const normalizeDoi = (doi: string | null | undefined): string | undefined => {
  const cleaned = sanitizeText(doi);
  if (!cleaned) {
    return undefined;
  }

  return cleaned.replace(/^https?:\/\/doi\.org\//i, '');
};

const rebuildAbstract = (
  abstractInvertedIndex: Record<string, number[]> | null | undefined,
): string | undefined => {
  if (!abstractInvertedIndex) {
    return undefined;
  }

  const orderedTokens = Object.entries(abstractInvertedIndex)
    .flatMap(([word, positions]) => positions.map((position) => ({ word, position })))
    .sort((left, right) => left.position - right.position)
    .map((entry) => entry.word);

  return sanitizeText(orderedTokens.join(' '));
};

export const fetchOpenAlexPublications = async (
  query: string,
  limit: number,
): Promise<NormalizedPublication[]> => {
  const params = new URLSearchParams({
    search: query,
    'per-page': String(limit),
  });

  const response = await fetchJson<unknown>(`${OPENALEX_WORKS_ENDPOINT}?${params.toString()}`);
  const parsed = openAlexResponseSchema.parse(response);

  return parsed.results.flatMap((rawItem) => {
    const parsedItem = openAlexWorkSchema.safeParse(rawItem);
    if (!parsedItem.success) {
      return [];
    }

    const item = parsedItem.data;
    const title = sanitizeText(item.display_name ?? item.title);
    const sourceId = openAlexIdToSourceId(item.id);

    if (!title || !sourceId) {
      return [];
    }

    const publicationDate = sanitizeText(item.publication_date ?? undefined);
    const authors = uniqueStrings(
      (item.authorships ?? []).map((authorship) => sanitizeText(authorship.author?.display_name)),
    );

    const publication: NormalizedPublication = {
      source: 'openalex',
      sourceId,
      title,
      abstract: rebuildAbstract(item.abstract_inverted_index),
      url: safeUrl(item.primary_location?.landing_page_url ?? item.id),
      doi: normalizeDoi(item.doi),
      journal: sanitizeText(item.primary_location?.source?.display_name),
      publicationDate,
      year:
        typeof item.publication_year === 'number'
          ? item.publication_year
          : extractYear(publicationDate),
      authors,
      citationCount:
        typeof item.cited_by_count === 'number' && item.cited_by_count >= 0
          ? item.cited_by_count
          : undefined,
    };

    return [publication];
  });
};
