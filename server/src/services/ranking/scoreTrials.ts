import type { NormalizedTrial } from '../../types/retrieval';
import type { RecencyPreference } from '../../types/queryUnderstanding';
import type { RankingScores } from '../../types/answer';
import { extractRelevantSnippets } from '../snippets/extractRelevantSnippets';
import type { RankingContext } from './scorePublications';

export interface RankedTrialCandidate {
  item: NormalizedTrial;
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

const calculateRecencyScore = (trial: NormalizedTrial, recencyPreference: RecencyPreference): number => {
  const year = toYear(trial.startDate) ?? toYear(trial.completionDate);

  if (!year) {
    return 0.55;
  }

  const currentYear = new Date().getFullYear();
  const age = Math.max(0, currentYear - year);

  let base = 0.2;
  if (age <= 1) {
    base = 1;
  } else if (age <= 3) {
    base = 0.85;
  } else if (age <= 6) {
    base = 0.65;
  } else {
    base = 0.4;
  }

  if (recencyPreference === 'high') {
    return base;
  }

  if (recencyPreference === 'medium') {
    return clamp(0.65 * base + 0.35);
  }

  return clamp(0.35 * base + 0.65);
};

const calculateDiseaseMatch = (trial: NormalizedTrial, normalizedDisease: string | null): number => {
  if (!normalizedDisease) {
    return 0.55;
  }

  const haystack = [trial.title, ...trial.conditions, ...trial.interventions].join(' ').toLowerCase();

  if (haystack.includes(normalizedDisease.toLowerCase())) {
    return 1;
  }

  const diseaseTokens = tokenize(normalizedDisease);
  if (diseaseTokens.length === 0) {
    return 0.55;
  }

  return clamp(overlapRatio(tokenize(haystack), new Set(diseaseTokens)) * 1.3);
};

const calculateCredibility = (_trial: NormalizedTrial): number => {
  return 1;
};

const calculateIntentAlignment = (trial: NormalizedTrial, context: RankingContext): number => {
  if (!context.needsTrials) {
    return 0.2;
  }

  const text = [trial.title, ...trial.conditions, ...trial.interventions].join(' ').toLowerCase();

  if (context.intent === 'clinical_trials_lookup') {
    return 1;
  }

  if (context.intent === 'treatment_evidence_lookup') {
    return /(intervention|drug|treatment|therapy|dose)/.test(text) ? 1 : 0.78;
  }

  if (context.intent === 'research_landscape') {
    return 0.55;
  }

  if (context.intent === 'safety_question') {
    return /(safety|risk|adverse|toxicity)/.test(text) ? 0.9 : 0.65;
  }

  return 0.84;
};

const calculateLexical = (trial: NormalizedTrial, context: RankingContext, rawSnippet: string | undefined): number => {
  const targetTokens = new Set(
    tokenize([context.resolvedStandaloneQuestion, ...context.expandedQueries].join(' ')),
  );

  const titleTokens = tokenize(trial.title);
  const contentTokens = tokenize(
    [rawSnippet ?? '', ...trial.conditions, ...trial.interventions].join(' '),
  );

  const titleOverlap = overlapRatio(titleTokens, targetTokens);
  const contentOverlap = overlapRatio(contentTokens, targetTokens);

  return clamp(0.6 * titleOverlap + 0.4 * contentOverlap);
};

export const scoreTrials = (
  trials: NormalizedTrial[],
  context: RankingContext,
  weights: RankingWeights = DEFAULT_WEIGHTS,
): RankedTrialCandidate[] => {
  return trials
    .map((trial) => {
      const snippetResult = extractRelevantSnippets({
        textBlocks: [trial.title, ...trial.conditions, ...trial.interventions],
        resolvedStandaloneQuestion: context.resolvedStandaloneQuestion,
        expandedQueries: context.expandedQueries,
        diseaseContext: context.normalizedDisease,
      });

      const lexical = calculateLexical(trial, context, snippetResult.rawSnippet);
      const diseaseMatch = calculateDiseaseMatch(trial, context.normalizedDisease);
      const recency = calculateRecencyScore(trial, context.recencyPreference);
      const credibility = calculateCredibility(trial);
      const intent = calculateIntentAlignment(trial, context);

      const final = clamp(
        weights.lexical * lexical +
          weights.diseaseMatch * diseaseMatch +
          weights.recency * recency +
          weights.credibility * credibility +
          weights.intent * intent,
      );

      return {
        item: trial,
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
