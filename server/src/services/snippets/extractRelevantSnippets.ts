import { sentenceSplit } from './sentenceSplit';

interface SnippetExtractionInput {
  textBlocks: string[];
  resolvedStandaloneQuestion: string;
  expandedQueries: string[];
  diseaseContext: string | null;
  maxSnippets?: number;
  maxSnippetLength?: number;
}

interface RankedSnippet {
  snippet: string;
  score: number;
}

const STOP_WORDS = new Set([
  'the',
  'a',
  'an',
  'and',
  'or',
  'to',
  'of',
  'in',
  'for',
  'on',
  'with',
  'at',
  'by',
  'from',
  'is',
  'are',
  'was',
  'were',
  'be',
  'can',
  'i',
  'it',
  'this',
  'that',
]);

const toTokens = (value: string): string[] => {
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));
};

const unique = (values: string[]): string[] => Array.from(new Set(values));

const overlapRatio = (tokens: string[], targetTokens: Set<string>): number => {
  if (tokens.length === 0) {
    return 0;
  }

  const matches = tokens.filter((token) => targetTokens.has(token)).length;
  return matches / tokens.length;
};

const clamp = (value: number): number => {
  if (value < 0) {
    return 0;
  }

  if (value > 1) {
    return 1;
  }

  return value;
};

const buildSnippetScore = (snippet: string, targets: { query: Set<string>; expansion: Set<string>; disease: Set<string> }): number => {
  const snippetTokens = toTokens(snippet);

  const questionOverlap = overlapRatio(snippetTokens, targets.query);
  const expansionOverlap = overlapRatio(snippetTokens, targets.expansion);
  const diseaseOverlap = overlapRatio(snippetTokens, targets.disease);

  return clamp(0.55 * questionOverlap + 0.3 * expansionOverlap + 0.15 * diseaseOverlap);
};

const truncateSnippet = (snippet: string, maxLength: number): string => {
  if (snippet.length <= maxLength) {
    return snippet;
  }

  return `${snippet.slice(0, maxLength - 3).trim()}...`;
};

export const extractRelevantSnippets = (input: SnippetExtractionInput): { rawSnippet?: string; snippets: string[] } => {
  const maxSnippets = input.maxSnippets ?? 2;
  const maxSnippetLength = input.maxSnippetLength ?? 340;

  const queryTokens = new Set(toTokens(input.resolvedStandaloneQuestion));
  const expansionTokens = new Set(toTokens(input.expandedQueries.join(' ')));
  const diseaseTokens = new Set(toTokens(input.diseaseContext ?? ''));

  const candidates = unique(
    input.textBlocks.flatMap((textBlock) => sentenceSplit(textBlock)).filter((sentence) => sentence.length >= 30),
  );

  const ranked: RankedSnippet[] = candidates
    .map((snippet) => ({
      snippet,
      score: buildSnippetScore(snippet, {
        query: queryTokens,
        expansion: expansionTokens,
        disease: diseaseTokens,
      }),
    }))
    .sort((left, right) => right.score - left.score)
    .slice(0, maxSnippets);

  if (ranked.length === 0 && input.textBlocks.length > 0) {
    const fallback = truncateSnippet(input.textBlocks[0].replace(/\s+/g, ' ').trim(), maxSnippetLength);

    if (!fallback) {
      return { snippets: [] };
    }

    return {
      rawSnippet: fallback,
      snippets: [fallback],
    };
  }

  const snippets = ranked.map((entry) => truncateSnippet(entry.snippet, maxSnippetLength));

  return {
    rawSnippet: snippets[0],
    snippets,
  };
};
