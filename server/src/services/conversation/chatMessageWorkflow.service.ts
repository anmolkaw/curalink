import { env } from '../../config/env';
import type {
  FinalAnswer,
  SelectedPublicationSource,
  SelectedTrialSource,
  SynthesisEvidenceInput,
} from '../../types/answer';
import { finalAnswerSchema } from '../../types/answer';
import type { StructuredInput } from '../../types/chat';
import type { RecencyPreference } from '../../types/queryUnderstanding';
import type { NormalizedPublication, NormalizedTrial, RetrievalResult } from '../../types/retrieval';
import { ollamaService } from '../llm/ollama.service';
import { understandQuery } from '../query-understanding/queryUnderstanding.orchestrator';
import { scorePublications, type RankingContext } from '../ranking/scorePublications';
import { selectTopResults } from '../ranking/selectTopResults';
import { scoreTrials } from '../ranking/scoreTrials';
import { retrieveFromAllSources } from '../retrieval/retrieval.orchestrator';
import { buildCitationMap } from '../citations/buildCitationMap';
import {
  getRecentSessionMessages,
  getSessionByIdOrThrow,
  storeMessage,
  updateSessionContext,
} from './conversation.service';

interface ProcessChatMessageInput {
  sessionId: string;
  content: string;
  structuredInput?: StructuredInput;
}

interface RetrievedCounts {
  pubmed: number;
  openalex: number;
  clinicalTrials: number;
}

interface FinalChatResponse {
  sessionId: string;
  queryUnderstanding: {
    resolvedStandaloneQuestion: string;
    normalizedDisease: string | null;
    intent: string;
    topic: string | null;
    needsPublications: boolean;
    needsTrials: boolean;
    recencyPreference: RecencyPreference;
    expandedQueries: string[];
  };
  answer: FinalAnswer;
  sources: {
    publications: SelectedPublicationSource[];
    trials: SelectedTrialSource[];
  };
  meta: {
    retrievedCounts: RetrievedCounts;
    selectedCounts: {
      publications: number;
      trials: number;
    };
    cacheHit: boolean;
    errors: string[];
  };
}

const dedupePublications = (items: NormalizedPublication[]): NormalizedPublication[] => {
  const map = new Map<string, NormalizedPublication>();

  for (const item of items) {
    const key = `${item.source}:${item.sourceId}`;

    if (!map.has(key)) {
      map.set(key, item);
    }
  }

  return Array.from(map.values());
};

const dedupeTrials = (items: NormalizedTrial[]): NormalizedTrial[] => {
  const map = new Map<string, NormalizedTrial>();

  for (const item of items) {
    const key = `${item.source}:${item.sourceId}`;

    if (!map.has(key)) {
      map.set(key, item);
    }
  }

  return Array.from(map.values());
};

const buildRetrievedCounts = (
  publications: NormalizedPublication[],
  trials: NormalizedTrial[],
): RetrievedCounts => {
  return {
    pubmed: publications.filter((item) => item.source === 'pubmed').length,
    openalex: publications.filter((item) => item.source === 'openalex').length,
    clinicalTrials: trials.length,
  };
};

const mergeRetrievalResults = (
  results: Array<{ query: string; result: RetrievalResult }>,
  options: {
    needsPublications: boolean;
    needsTrials: boolean;
  },
): {
  publications: NormalizedPublication[];
  trials: NormalizedTrial[];
  errors: string[];
  cacheHit: boolean;
  retrievedCounts: RetrievedCounts;
} => {
  const mergedPublications = dedupePublications(
    results.flatMap((item) => item.result.publications),
  );
  const mergedTrials = dedupeTrials(results.flatMap((item) => item.result.trials));

  const publications = options.needsPublications ? mergedPublications : [];
  const trials = options.needsTrials ? mergedTrials : [];

  const errors = Array.from(
    new Set(
      results.flatMap((item) =>
        item.result.meta.sourceErrors.map(
          (sourceError) => `[${sourceError.source}] ${item.query}: ${sourceError.message}`,
        ),
      ),
    ),
  );

  const cacheHit = results.length > 0 && results.every((item) => item.result.meta.cacheHit);

  return {
    publications,
    trials,
    errors,
    cacheHit,
    retrievedCounts: buildRetrievedCounts(publications, trials),
  };
};

const buildFallbackAnswer = (input: {
  normalizedDisease: string | null;
  resolvedStandaloneQuestion: string;
  selectedPublications: SelectedPublicationSource[];
  selectedTrials: SelectedTrialSource[];
  limitations: string[];
}): FinalAnswer => {
  const defaultCondition = input.normalizedDisease
    ? `Based on the retrieved studies, evidence was reviewed for ${input.normalizedDisease}.`
    : 'Based on the retrieved studies, evidence was reviewed for the submitted medical research query.';

  const researchInsights = [
    ...input.selectedPublications.slice(0, 3).map((source) => ({
      claim: `Retrieved publication evidence: ${source.title}`,
      supportingSourceIds: [source.citationLabel],
    })),
    ...input.selectedTrials.slice(0, 1).map((source) => ({
      claim: `Related clinical trial activity was identified: ${source.title}`,
      supportingSourceIds: [source.citationLabel],
    })),
  ];

  const clinicalTrials = input.selectedTrials.slice(0, 3).map((source) => ({
    trialId: source.citationLabel,
    whyRelevant: source.rawSnippet ?? `Potentially relevant trial in the context of ${input.resolvedStandaloneQuestion}.`,
  }));

  const personalizedNotes = [
    `Interpret findings in the specific context of: ${input.resolvedStandaloneQuestion}.`,
    'Use this evidence summary to discuss options with a licensed clinician.',
  ];

  const safetyNote =
    'This research summary is informational only and is not a diagnosis or treatment plan. Clinical decisions require professional medical judgment.';

  const limitations = [
    ...input.limitations,
    'This answer is constrained to retrieved sources and may miss newer or unavailable evidence.',
  ];

  return finalAnswerSchema.parse({
    conditionOverview: defaultCondition,
    researchInsights,
    clinicalTrials,
    personalizedNotes,
    safetyNote,
    limitations,
  });
};

const sanitizeSynthesisOutput = (
  candidate: FinalAnswer,
  selectedPublications: SelectedPublicationSource[],
  selectedTrials: SelectedTrialSource[],
): FinalAnswer => {
  const allSourceIds = new Set<string>([
    ...selectedPublications.map((source) => source.citationLabel),
    ...selectedTrials.map((source) => source.citationLabel),
  ]);

  const trialIds = new Set<string>(selectedTrials.map((source) => source.citationLabel));

  const researchInsights = candidate.researchInsights
    .map((insight) => ({
      ...insight,
      supportingSourceIds: insight.supportingSourceIds.filter((id) => allSourceIds.has(id)),
    }))
    .filter((insight) => insight.supportingSourceIds.length > 0);

  const clinicalTrials = candidate.clinicalTrials
    .map((trial) => {
      const trialId = trialIds.has(trial.trialId)
        ? trial.trialId
        : selectedTrials[0]?.citationLabel;

      if (!trialId) {
        return null;
      }

      return {
        trialId,
        whyRelevant: trial.whyRelevant,
      };
    })
    .filter((trial): trial is { trialId: string; whyRelevant: string } => trial !== null);

  return finalAnswerSchema.parse({
    ...candidate,
    researchInsights,
    clinicalTrials,
  });
};

const buildSynthesisEvidence = (input: {
  resolvedStandaloneQuestion: string;
  normalizedDisease: string | null;
  intent: string;
  topic: string | null;
  recencyPreference: RecencyPreference;
  publications: SelectedPublicationSource[];
  trials: SelectedTrialSource[];
}): SynthesisEvidenceInput => {
  return {
    resolvedStandaloneQuestion: input.resolvedStandaloneQuestion,
    normalizedDisease: input.normalizedDisease,
    intent: input.intent,
    topic: input.topic,
    recencyPreference: input.recencyPreference,
    publications: input.publications.map((source) => ({
      citationLabel: source.citationLabel,
      title: source.title,
      source: source.source,
      year: source.year,
      url: source.url,
      authors: source.authors,
      rawSnippet: source.rawSnippet,
    })),
    trials: input.trials.map((source) => ({
      citationLabel: source.citationLabel,
      title: source.title,
      status: source.status,
      source: source.source,
      url: source.url,
      rawSnippet: source.rawSnippet,
    })),
  };
};

export const processChatMessage = async (
  input: ProcessChatMessageInput,
): Promise<FinalChatResponse> => {
  const session = await getSessionByIdOrThrow(input.sessionId);

  const recentMessages = await getRecentSessionMessages(input.sessionId, 8);
  const lastUserMessage = recentMessages.find((message) => message.role === 'user')?.content;

  await storeMessage({
    sessionId: input.sessionId,
    role: 'user',
    content: input.content,
    structuredInput: input.structuredInput,
  });

  const queryContext = await understandQuery({
    userMessage: input.content,
    structuredInput: input.structuredInput,
    sessionContext: {
      diseaseContext: session.diseaseContext,
      location: session.location,
      lastUserMessage,
    },
  });

  const retrievalQueries = queryContext.retrievalQueries;

  const retrievalRuns = queryContext.followUp.needsFreshRetrieval
    ? await Promise.all(
        retrievalQueries.map(async (query) => ({
          query,
          result: await retrieveFromAllSources(query, {
            limitPerSource: env.RETRIEVAL_LIMIT_PER_SOURCE,
          }),
        })),
      )
    : [];

  const retrieval = mergeRetrievalResults(retrievalRuns, {
    needsPublications: queryContext.queryExpansion.needsPublications,
    needsTrials: queryContext.queryExpansion.needsTrials,
  });

  const rankingContext: RankingContext = {
    resolvedStandaloneQuestion: queryContext.followUp.resolvedStandaloneQuestion,
    expandedQueries: queryContext.queryExpansion.expandedQueries,
    normalizedDisease: queryContext.queryExpansion.normalizedDisease,
    intent: queryContext.queryExpansion.intent,
    topic: queryContext.queryExpansion.topic,
    recencyPreference: queryContext.queryExpansion.recencyPreference,
    needsPublications: queryContext.queryExpansion.needsPublications,
    needsTrials: queryContext.queryExpansion.needsTrials,
  };

  const rankedPublications = scorePublications(retrieval.publications, rankingContext);
  const rankedTrials = scoreTrials(retrieval.trials, rankingContext);

  const selected = selectTopResults({
    intent: queryContext.queryExpansion.intent,
    needsPublications: queryContext.queryExpansion.needsPublications,
    needsTrials: queryContext.queryExpansion.needsTrials,
    rankedPublications,
    rankedTrials,
  });

  const citationMap = buildCitationMap(selected.publications, selected.trials);

  const synthesisEvidence = buildSynthesisEvidence({
    resolvedStandaloneQuestion: queryContext.followUp.resolvedStandaloneQuestion,
    normalizedDisease: queryContext.queryExpansion.normalizedDisease,
    intent: queryContext.queryExpansion.intent,
    topic: queryContext.queryExpansion.topic,
    recencyPreference: queryContext.queryExpansion.recencyPreference,
    publications: citationMap.publications,
    trials: citationMap.trials,
  });

  const responseErrors = [...retrieval.errors];

  let answer: FinalAnswer;

  try {
    const synthesized = await ollamaService.synthesizeAnswer({
      evidence: synthesisEvidence,
    });

    answer = sanitizeSynthesisOutput(synthesized, citationMap.publications, citationMap.trials);
  } catch (error) {
    const synthesisError = error instanceof Error ? error.message : 'Unknown synthesis failure';
    responseErrors.push(`[synthesis] ${synthesisError}`);

    answer = buildFallbackAnswer({
      normalizedDisease: queryContext.queryExpansion.normalizedDisease,
      resolvedStandaloneQuestion: queryContext.followUp.resolvedStandaloneQuestion,
      selectedPublications: citationMap.publications,
      selectedTrials: citationMap.trials,
      limitations: ['Structured synthesis fallback was used due to temporary model failure.'],
    });
  }

  await updateSessionContext(input.sessionId, {
    diseaseContext:
      queryContext.queryExpansion.normalizedDisease ?? queryContext.followUp.carryForwardDisease,
    location: queryContext.followUp.carryForwardLocation ?? input.structuredInput?.location,
    activeTopic: queryContext.queryExpansion.topic,
  });

  const assistantMessage = answer.conditionOverview;

  const responsePayload: FinalChatResponse = {
    sessionId: input.sessionId,
    queryUnderstanding: {
      resolvedStandaloneQuestion: queryContext.followUp.resolvedStandaloneQuestion,
      normalizedDisease: queryContext.queryExpansion.normalizedDisease,
      intent: queryContext.queryExpansion.intent,
      topic: queryContext.queryExpansion.topic,
      needsPublications: queryContext.queryExpansion.needsPublications,
      needsTrials: queryContext.queryExpansion.needsTrials,
      recencyPreference: queryContext.queryExpansion.recencyPreference,
      expandedQueries: queryContext.queryExpansion.expandedQueries,
    },
    answer,
    sources: {
      publications: citationMap.publications,
      trials: citationMap.trials,
    },
    meta: {
      retrievedCounts: retrieval.retrievedCounts,
      selectedCounts: {
        publications: citationMap.publications.length,
        trials: citationMap.trials.length,
      },
      cacheHit: retrieval.cacheHit,
      errors: responseErrors,
    },
  };

  await storeMessage({
    sessionId: input.sessionId,
    role: 'assistant',
    content: assistantMessage,
    retrievalSummary: {
      expandedQueries: queryContext.queryExpansion.expandedQueries,
      publicationCount: retrieval.publications.length,
      trialCount: retrieval.trials.length,
      selectedPublicationIds: citationMap.publications.map((item) => item.id),
      selectedTrialIds: citationMap.trials.map((item) => item.id),
    },
    answerPayload: {
      type: 'final_structured_answer',
      payload: responsePayload,
    },
  });

  return responsePayload;
};
