import type { NormalizedPublication } from '../../types/retrieval';
import type { RecencyPreference } from '../../types/queryUnderstanding';
import type { RankingScores } from '../../types/answer';
import { extractRelevantSnippets } from '../snippets/extractRelevantSnippets';

export interface RankingContext {
  resolvedStandaloneQuestion: string;
  expandedQueries: string[];
  normalizedDisease: string | null;
  intent: string;
  topic: string | null;
  recencyPreference: RecencyPreference;
  needsPublications: boolean;
  needsTrials: boolean;
}

export interface RankedPublicationCandidate {
  item: NormalizedPublication;
  rawSnippet?: string;
  snippets: string[];
  scores: RankingScores;
}

interface RankingWeights {
  lexical: number;
  diseaseMatch: number;
  recency: number;
  credibility: number;
  intent: number;
}

const DEFAULT_WEIGHTS: RankingWeights = {
  lexical: 0.35,
  diseaseMatch: 0.2,
  recency: 0.15,
  credibility: 0.15,
  intent: 0.15,
};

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

const clamp = (value: number): number => {
  if (value < 0) {
    return 0;
  }

  if (value > 1) {
    return 1;
  }

  return value;
};

const tokenize = (value: string): string[] => {
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));
};

const overlapRatio = (tokens: string[], targetTokens: Set<string>): number => {
  if (tokens.length === 0) {
    return 0;
  }

  const matches = tokens.filter((token) => targetTokens.has(token)).length;
  return matches / tokens.length;
};

const toYear = (value: string | undefined): number | undefined => {
  if (!value) {
    return undefined;
  }

  const match = value.match(/(19|20)\d{2}/);
  return match ? Number(match[0]) : undefined;
};

const calculateRecencyScore = (
  year: number | undefined,
  recencyPreference: RecencyPreference,
): number => {
  if (!year) {
    return 0.45;
  }

  const currentYear = new Date().getFullYear();
  const age = Math.max(0, currentYear - year);

  let base = 0.2;
  if (age <= 1) {
    base = 1;
  } else if (age <= 3) {
    base = 0.85;
  } else if (age <= 5) {
    base = 0.7;
  } else if (age <= 10) {
    base = 0.5;
  } else {
    base = 0.3;
  }

  if (recencyPreference === 'high') {
    return base;
  }

  if (recencyPreference === 'medium') {
    return clamp(0.65 * base + 0.35);
  }

  return clamp(0.35 * base + 0.65);
};

const calculateDiseaseMatch = (
  publication: NormalizedPublication,
  normalizedDisease: string | null,
): number => {
  if (!normalizedDisease) {
    return 0.55;
  }

  const haystack = [publication.title, publication.abstract, publication.journal]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (haystack.includes(normalizedDisease.toLowerCase())) {
    return 1;
  }

  const diseaseTokens = tokenize(normalizedDisease);
  if (diseaseTokens.length === 0) {
    return 0.55;
  }

  return clamp(overlapRatio(tokenize(haystack), new Set(diseaseTokens)) * 1.4);
};

const calculateCredibility = (publication: NormalizedPublication): number => {
  if (publication.source === 'pubmed') {
    return 1;
  }

  if (publication.source === 'openalex') {
    return 0.78;
  }

  return 0.7;
};

const calculateIntentAlignment = (
  publication: NormalizedPublication,
  context: RankingContext,
): number => {
  if (!context.needsPublications) {
    return 0.2;
  }

  const text = [publication.title, publication.abstract, publication.journal].filter(Boolean).join(' ').toLowerCase();

  if (context.intent === 'clinical_trials_lookup') {
    return 0.45;
  }

  if (context.intent === 'research_landscape') {
    if (publication.authors.length >= 3) {
      return 1;
    }

    return 0.75;
  }

  if (context.intent === 'treatment_evidence_lookup') {
    return /(treat|therapy|intervention|response)/.test(text) ? 1 : 0.72;
  }

  if (context.intent === 'safety_question') {
    return /(safety|adverse|toxicity|interaction|risk)/.test(text) ? 1 : 0.65;
  }

  return 0.82;
};

const calculateLexical = (
  publication: NormalizedPublication,
  context: RankingContext,
  rawSnippet: string | undefined,
): number => {
  const questionTokens = new Set(
    tokenize([context.resolvedStandaloneQuestion, ...context.expandedQueries].join(' ')),
  );

  const titleTokens = tokenize(publication.title);
  const abstractTokens = tokenize(publication.abstract ?? rawSnippet ?? '');

  const titleOverlap = overlapRatio(titleTokens, questionTokens);
  const abstractOverlap = overlapRatio(abstractTokens, questionTokens);

  return clamp(0.65 * titleOverlap + 0.35 * abstractOverlap);
};

export const scorePublications = (
  publications: NormalizedPublication[],
  context: RankingContext,
  weights: RankingWeights = DEFAULT_WEIGHTS,
): RankedPublicationCandidate[] => {
  return publications
    .map((publication) => {
      const snippetResult = extractRelevantSnippets({
        textBlocks: [publication.abstract ?? '', publication.title].filter(Boolean),
        resolvedStandaloneQuestion: context.resolvedStandaloneQuestion,
        expandedQueries: context.expandedQueries,
        diseaseContext: context.normalizedDisease,
      });

      const lexical = calculateLexical(publication, context, snippetResult.rawSnippet);
      const diseaseMatch = calculateDiseaseMatch(publication, context.normalizedDisease);
      const recency = calculateRecencyScore(
        publication.year ?? toYear(publication.publicationDate),
        context.recencyPreference,
      );
      const credibility = calculateCredibility(publication);
      const intent = calculateIntentAlignment(publication, context);

      const final = clamp(
        weights.lexical * lexical +
          weights.diseaseMatch * diseaseMatch +
          weights.recency * recency +
          weights.credibility * credibility +
          weights.intent * intent,
      );

      return {
        item: publication,
        rawSnippet: snippetResult.rawSnippet,
        snippets: snippetResult.snippets,
        scores: {
          lexical,
          diseaseMatch,
          recency,
          credibility,
          intent,
          final,
        },
      };
    })
    .sort((left, right) => right.scores.final - left.scores.final);
};
