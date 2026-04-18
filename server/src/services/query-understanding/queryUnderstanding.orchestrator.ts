import type { StructuredInput } from '../../types/chat';
import type { FollowUpResolutionResult, QueryExpansionResult } from '../../types/queryUnderstanding';
import { expandQueries } from './expandQueries';
import { parseUserIntent } from './parseUserIntent';
import { resolveFollowUp } from './resolveFollowUp';

interface QueryUnderstandingInput {
  userMessage: string;
  structuredInput?: StructuredInput;
  sessionContext?: {
    diseaseContext?: string | null;
    location?: string | null;
    lastUserMessage?: string | null;
  };
}

export interface QueryUnderstandingOutput {
  followUp: FollowUpResolutionResult;
  queryExpansion: QueryExpansionResult;
  retrievalQueries: string[];
}

const sanitize = (value: string | null | undefined): string | null => {
  if (!value) {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const buildRetrievalQueries = (
  resolvedStandaloneQuestion: string,
  expandedQueries: string[],
): string[] => {
  const merged = Array.from(new Set([resolvedStandaloneQuestion, ...expandedQueries]));
  return merged.slice(0, 3);
};

export const understandQuery = async (
  input: QueryUnderstandingInput,
): Promise<QueryUnderstandingOutput> => {
  const followUp = await resolveFollowUp({
    userMessage: input.userMessage,
    structuredInput: input.structuredInput,
    sessionDiseaseContext: sanitize(input.sessionContext?.diseaseContext),
    sessionLocation: sanitize(input.sessionContext?.location),
    lastUserMessage: sanitize(input.sessionContext?.lastUserMessage),
  });

  const parsedIntent = await parseUserIntent({
    resolvedStandaloneQuestion: followUp.resolvedStandaloneQuestion,
    structuredInput: input.structuredInput,
    carryForwardDisease: followUp.carryForwardDisease,
    carryForwardLocation: followUp.carryForwardLocation,
  });

  const queryExpansion = await expandQueries({
    resolvedStandaloneQuestion: followUp.resolvedStandaloneQuestion,
    intentResult: {
      ...parsedIntent,
      normalizedDisease: parsedIntent.normalizedDisease ?? followUp.carryForwardDisease,
    },
    location: followUp.carryForwardLocation,
  });

  return {
    followUp,
    queryExpansion,
    retrievalQueries: buildRetrievalQueries(
      followUp.resolvedStandaloneQuestion,
      queryExpansion.expandedQueries,
    ),
  };
};
