export type MessageRole = 'user' | 'assistant' | 'system';

export interface StructuredInput {
  disease?: string;
  additionalQuery?: string;
  location?: string;
}

export interface StructuredFormValues {
  patientName: string;
  disease: string;
  additionalQuery: string;
  location: string;
}

export interface ChatSession {
  _id: string;
  sessionId: string;
  patientName?: string;
  diseaseContext?: string;
  location?: string;
  activeTopics: string[];
  createdAt: string;
  updatedAt: string;
}

export interface QueryUnderstanding {
  resolvedStandaloneQuestion: string;
  normalizedDisease: string | null;
  intent: string;
  topic: string | null;
  needsPublications: boolean;
  needsTrials: boolean;
  recencyPreference: 'high' | 'medium' | 'low';
  expandedQueries: string[];
}

export interface FinalAnswer {
  conditionOverview: string;
  researchInsights: Array<{
    claim: string;
    supportingSourceIds: string[];
  }>;
  clinicalTrials: Array<{
    trialId: string;
    whyRelevant: string;
  }>;
  personalizedNotes: string[];
  safetyNote: string;
  limitations: string[];
}

export interface SourceScores {
  lexical: number;
  diseaseMatch: number;
  recency: number;
  credibility: number;
  intent: number;
  final: number;
}

export interface PublicationSource {
  citationLabel: string;
  id: string;
  title: string;
  authors: string[];
  year?: number;
  source: string;
  url?: string;
  rawSnippet?: string;
  scores: SourceScores;
}

export interface TrialSource {
  citationLabel: string;
  id: string;
  title: string;
  status?: string;
  source: string;
  url?: string;
  rawSnippet?: string;
  scores: SourceScores;
}

export interface FinalResponseMeta {
  retrievedCounts: {
    pubmed: number;
    openalex: number;
    clinicalTrials: number;
  };
  selectedCounts: {
    publications: number;
    trials: number;
  };
  cacheHit: boolean;
  errors: string[];
}

export interface FinalChatResponse {
  sessionId: string;
  queryUnderstanding: QueryUnderstanding;
  answer: FinalAnswer;
  sources: {
    publications: PublicationSource[];
    trials: TrialSource[];
  };
  meta: FinalResponseMeta;
}

export interface RetrievalSummary {
  expandedQueries: string[];
  publicationCount: number;
  trialCount: number;
  selectedPublicationIds: string[];
  selectedTrialIds: string[];
}

export interface FinalStructuredAnswerPayload {
  type: 'final_structured_answer';
  payload: FinalChatResponse;
}

export type ChatMessageAnswerPayload = FinalStructuredAnswerPayload | Record<string, unknown>;

export interface ChatMessage {
  _id: string;
  sessionId: string;
  role: MessageRole;
  content: string;
  structuredInput?: StructuredInput;
  retrievalSummary?: RetrievalSummary;
  answerPayload?: ChatMessageAnswerPayload;
  createdAt: string;
}

const isObject = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null;
};

const isFinalChatResponseLike = (value: unknown): value is FinalChatResponse => {
  if (!isObject(value)) {
    return false;
  }

  return (
    typeof value.sessionId === 'string' &&
    isObject(value.queryUnderstanding) &&
    isObject(value.answer) &&
    isObject(value.sources) &&
    Array.isArray((value.sources as { publications?: unknown }).publications) &&
    Array.isArray((value.sources as { trials?: unknown }).trials) &&
    isObject(value.meta)
  );
};

export const getFinalResponseFromMessage = (message: ChatMessage): FinalChatResponse | null => {
  const payload = message.answerPayload;

  if (!payload || !isObject(payload)) {
    return null;
  }

  if (payload.type === 'final_structured_answer' && isFinalChatResponseLike(payload.payload)) {
    return payload.payload;
  }

  if (isFinalChatResponseLike(payload)) {
    return payload;
  }

  return null;
};
