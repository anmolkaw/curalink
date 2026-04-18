import { z } from 'zod';

import type { NormalizedPublication } from '../../types/retrieval';
import { extractYear, sanitizeText, uniqueStrings } from './helpers';
import { fetchJson } from './http';

const PUBMED_SEARCH_ENDPOINT = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi';
const PUBMED_SUMMARY_ENDPOINT = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi';

const pubMedSearchSchema = z.object({
  esearchresult: z.object({
    idlist: z.array(z.string()).default([]),
  }),
});

const pubMedSummaryResponseSchema = z.object({
  result: z.record(z.unknown()),
});

const pubMedSummaryItemSchema = z
  .object({
    uid: z.string().optional(),
    title: z.string().optional(),
    pubdate: z.string().optional(),
    fulljournalname: z.string().optional(),
    source: z.string().optional(),
    authors: z
      .array(
        z.object({
          name: z.string().optional(),
        }),
      )
      .optional(),
    articleids: z
      .array(
        z.object({
          idtype: z.string().optional(),
          value: z.string().optional(),
        }),
      )
      .optional(),
    elocationid: z.string().optional(),
  })
  .passthrough();

const extractDoi = (item: z.infer<typeof pubMedSummaryItemSchema>): string | undefined => {
  const doiFromArticleIds = item.articleids?.find((articleId) => articleId.idtype === 'doi')?.value;
  const normalizedDoi = sanitizeText(doiFromArticleIds);

  if (normalizedDoi) {
    return normalizedDoi;
  }

  const elocation = sanitizeText(item.elocationid);
  if (!elocation) {
    return undefined;
  }

  const doiMatch = elocation.match(/10\.\d{4,9}\/[\-._;()/:A-Z0-9]+/i);
  return doiMatch ? doiMatch[0] : undefined;
};

export const fetchPubMedPublications = async (
  query: string,
  limit: number,
): Promise<NormalizedPublication[]> => {
  const searchParams = new URLSearchParams({
    db: 'pubmed',
    term: query,
    retmode: 'json',
    retmax: String(limit),
    sort: 'relevance',
  });

  const searchResponse = await fetchJson<unknown>(`${PUBMED_SEARCH_ENDPOINT}?${searchParams.toString()}`);
  const parsedSearch = pubMedSearchSchema.parse(searchResponse);
  const ids = parsedSearch.esearchresult.idlist;

  if (ids.length === 0) {
    return [];
  }

  const summaryParams = new URLSearchParams({
    db: 'pubmed',
    id: ids.join(','),
    retmode: 'json',
  });

  const summaryResponse = await fetchJson<unknown>(
    `${PUBMED_SUMMARY_ENDPOINT}?${summaryParams.toString()}`,
  );
  const parsedSummary = pubMedSummaryResponseSchema.parse(summaryResponse);

  return ids.flatMap((id) => {
    const rawItem = parsedSummary.result[id];
    const parsedItem = pubMedSummaryItemSchema.safeParse(rawItem);

    if (!parsedItem.success) {
      return [];
    }

    const item = parsedItem.data;
    const title = sanitizeText(item.title);

    if (!title) {
      return [];
    }

    const publicationDate = sanitizeText(item.pubdate);

    const publication: NormalizedPublication = {
      source: 'pubmed',
      sourceId: sanitizeText(item.uid) ?? id,
      title,
      url: `https://pubmed.ncbi.nlm.nih.gov/${id}/`,
      doi: extractDoi(item),
      journal: sanitizeText(item.fulljournalname ?? item.source),
      publicationDate,
      year: extractYear(publicationDate),
      authors: uniqueStrings((item.authors ?? []).map((author) => sanitizeText(author.name))),
    };

    return [publication];
  });
};
