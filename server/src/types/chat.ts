export type MessageRole = 'user' | 'assistant' | 'system';

export interface StructuredInput {
  disease?: string;
  additionalQuery?: string;
  location?: string;
}

export interface RetrievalSummary {
  expandedQueries: string[];
  publicationCount: number;
  trialCount: number;
  selectedPublicationIds: string[];
  selectedTrialIds: string[];
}
