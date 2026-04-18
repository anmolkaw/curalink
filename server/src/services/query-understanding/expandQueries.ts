import type { QueryExpansionResult, QueryIntentResult } from '../../types/queryUnderstanding';
import { queryExpansionResultSchema } from '../../types/queryUnderstanding';
import { ollamaService } from '../llm/ollama.service';
import { expandQueriesFallback } from './fallbackExpander';

interface ExpandQueriesInput {
  resolvedStandaloneQuestion: string;
  intentResult: QueryIntentResult;
  location: string | null;
}

const normalizeQueryList = (queries: string[]): string[] => {
  const deduped = Array.from(
    new Set(
      queries
        .map((query) => query.trim().replace(/\s+/g, ' '))
        .filter((query) => query.length > 0),
    ),
  );

  return deduped.slice(0, 8);
};

export const expandQueries = async (input: ExpandQueriesInput): Promise<QueryExpansionResult> => {
  const fallback = expandQueriesFallback(input);

  try {
    const llmResult = await ollamaService.expandQueries({
      resolvedStandaloneQuestion: input.resolvedStandaloneQuestion,
      normalizedDisease: input.intentResult.normalizedDisease,
      intent: input.intentResult.intent,
      topic: input.intentResult.topic,
      needsPublications: input.intentResult.needsPublications,
      needsTrials: input.intentResult.needsTrials,
      recencyPreference: input.intentResult.recencyPreference,
      location: input.location,
    });

    const expandedQueries = normalizeQueryList(llmResult.expandedQueries);

    const merged = {
      normalizedDisease: llmResult.normalizedDisease ?? input.intentResult.normalizedDisease,
      intent: llmResult.intent || input.intentResult.intent,
      topic: llmResult.topic ?? input.intentResult.topic,
      needsPublications: llmResult.needsPublications,
      needsTrials: llmResult.needsTrials,
      recencyPreference: llmResult.recencyPreference,
      expandedQueries,
    };

    if (merged.expandedQueries.length < 3) {
      return fallback;
    }

    return queryExpansionResultSchema.parse(merged);
  } catch {
    return fallback;
  }
};
