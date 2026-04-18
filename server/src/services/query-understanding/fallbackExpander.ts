import type { StructuredInput } from '../../types/chat';
import type {
  FollowUpResolutionResult,
  QueryExpansionResult,
  QueryIntentResult,
  RecencyPreference,
} from '../../types/queryUnderstanding';
import { followUpResolutionResultSchema, queryExpansionResultSchema } from '../../types/queryUnderstanding';

const COMMON_DISEASE_TERMS = [
  'lung cancer',
  'breast cancer',
  'prostate cancer',
  'colorectal cancer',
  'pancreatic cancer',
  'ovarian cancer',
  'melanoma',
  'leukemia',
  'lymphoma',
  'glioblastoma',
  'diabetes',
  'type 2 diabetes',
  'type 1 diabetes',
  'alzheimer',
  'alzheimer\'s disease',
  'parkinson',
  'asthma',
  'copd',
  'chronic kidney disease',
  'heart failure',
  'hypertension',
  'stroke',
];

const ACRONYM_EXPANSIONS: Record<string, string> = {
  tnbc: 'triple negative breast cancer',
  nsclc: 'non small cell lung cancer',
  sclc: 'small cell lung cancer',
  aml: 'acute myeloid leukemia',
  cml: 'chronic myeloid leukemia',
  ckd: 'chronic kidney disease',
  copd: 'chronic obstructive pulmonary disease',
};

interface FollowUpFallbackInput {
  userMessage: string;
  structuredInput?: StructuredInput;
  sessionDiseaseContext?: string | null;
  sessionLocation?: string | null;
}

interface ParseIntentFallbackInput {
  resolvedStandaloneQuestion: string;
  structuredInput?: StructuredInput;
  carryForwardDisease?: string | null;
  carryForwardLocation?: string | null;
}

interface ExpandQueriesFallbackInput {
  resolvedStandaloneQuestion: string;
  intentResult: QueryIntentResult;
  location: string | null;
}

const sanitizeText = (value: string | null | undefined): string | null => {
  if (!value) {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const unique = (values: Array<string | null | undefined>): string[] => {
  const seen = new Set<string>();

  for (const value of values) {
    if (!value) {
      continue;
    }

    seen.add(value.trim());
  }

  return Array.from(seen);
};

const normalizeAcronyms = (text: string): string => {
  let result = text;

  for (const [acronym, expansion] of Object.entries(ACRONYM_EXPANSIONS)) {
    result = result.replace(new RegExp(`\\b${acronym}\\b`, 'gi'), expansion);
  }

  return result;
};

const detectDiseaseFromText = (text: string): string | null => {
  const normalized = text.toLowerCase();

  for (const disease of COMMON_DISEASE_TERMS) {
    if (normalized.includes(disease.toLowerCase())) {
      return disease;
    }
  }

  const inContextMatch = normalized.match(
    /(?:for|with|in|about|regarding)\s+([a-z0-9\-\s']{3,50})(?:\?|\.|,|$)/i,
  );

  if (!inContextMatch) {
    return null;
  }

  const candidate = sanitizeText(inContextMatch[1]);
  return candidate;
};

const detectTopic = (text: string): string | null => {
  const normalized = text.toLowerCase();

  if (normalized.includes('trial')) {
    return 'clinical trials';
  }

  if (normalized.includes('treatment') || normalized.includes('therapy')) {
    return 'treatment options';
  }

  if (normalized.includes('researcher') || normalized.includes('author') || normalized.includes('expert')) {
    return 'research landscape';
  }

  if (
    normalized.includes('safe') ||
    normalized.includes('can i take') ||
    normalized.includes('interaction') ||
    normalized.includes('side effect') ||
    normalized.includes('supplement')
  ) {
    return 'safety and interactions';
  }

  if (normalized.includes('diagnos')) {
    return 'diagnosis';
  }

  if (normalized.includes('prognosis') || normalized.includes('survival')) {
    return 'prognosis';
  }

  return null;
};

const detectRecencyPreference = (text: string): RecencyPreference => {
  const normalized = text.toLowerCase();

  if (
    normalized.includes('latest') ||
    normalized.includes('recent') ||
    normalized.includes('new') ||
    normalized.includes('current') ||
    normalized.includes('up-to-date')
  ) {
    return 'high';
  }

  if (normalized.includes('overview') || normalized.includes('background') || normalized.includes('history')) {
    return 'low';
  }

  return 'medium';
};

const detectIntent = (text: string): string => {
  const normalized = text.toLowerCase();

  if (normalized.includes('trial')) {
    return 'clinical_trials_lookup';
  }

  if (
    normalized.includes('safe') ||
    normalized.includes('can i take') ||
    normalized.includes('interaction') ||
    normalized.includes('side effect')
  ) {
    return 'safety_question';
  }

  if (normalized.includes('researcher') || normalized.includes('author') || normalized.includes('expert')) {
    return 'research_landscape';
  }

  if (normalized.includes('treatment') || normalized.includes('therapy')) {
    return 'treatment_evidence_lookup';
  }

  return 'general_medical_research';
};

const detectSourceNeeds = (text: string): { needsPublications: boolean; needsTrials: boolean } => {
  const normalized = text.toLowerCase();

  const trialSignals = ['trial', 'clinical trial', 'recruiting', 'nct'];
  const publicationSignals = ['publication', 'paper', 'study', 'review', 'meta-analysis', 'journal'];

  const needsTrials = trialSignals.some((signal) => normalized.includes(signal));
  const needsPublications = publicationSignals.some((signal) => normalized.includes(signal));

  if (!needsTrials && !needsPublications) {
    return { needsPublications: true, needsTrials: true };
  }

  if (needsTrials && !needsPublications) {
    return { needsPublications: false, needsTrials: true };
  }

  return { needsPublications: true, needsTrials };
};

const isLikelyAcknowledgement = (text: string): boolean => {
  return /^(thanks|thank you|ok|okay|great|got it|understood|noted)[.!]?$/i.test(text.trim());
};

const isLikelyFollowUpQuestion = (text: string): boolean => {
  const normalized = text.toLowerCase().trim();

  if (normalized.length > 120) {
    return false;
  }

  if (/^(new question|different question|another topic|switching topic)/i.test(normalized)) {
    return false;
  }

  return /^(what about|how about|can i|is it|does it|and |also |would |should |could )/.test(normalized);
};

const addQuery = (collector: string[], value: string | null): void => {
  if (!value) {
    return;
  }

  const cleaned = normalizeAcronyms(value.trim().replace(/\s+/g, ' '));
  if (!cleaned) {
    return;
  }

  if (!collector.includes(cleaned)) {
    collector.push(cleaned);
  }
};

const limitQueries = (queries: string[]): string[] => {
  const bounded = queries.slice(0, 8);

  if (bounded.length >= 3) {
    return bounded;
  }

  const fallback = [...bounded];

  while (fallback.length < 3) {
    fallback.push(`${fallback[0] ?? 'medical research query'} evidence`);
  }

  return fallback.slice(0, 8);
};

export const resolveFollowUpFallback = (input: FollowUpFallbackInput): FollowUpResolutionResult => {
  const userMessage = sanitizeText(input.userMessage) ?? '';
  const structuredDisease = sanitizeText(input.structuredInput?.disease);
  const structuredLocation = sanitizeText(input.structuredInput?.location);
  const sessionDisease = sanitizeText(input.sessionDiseaseContext);
  const sessionLocation = sanitizeText(input.sessionLocation);

  const explicitDisease = structuredDisease ?? detectDiseaseFromText(userMessage);
  const explicitLocation = structuredLocation;

  const shouldCarrySessionDisease =
    !explicitDisease && Boolean(sessionDisease) && isLikelyFollowUpQuestion(userMessage);

  const carryForwardDisease = explicitDisease ?? (shouldCarrySessionDisease ? sessionDisease : null);
  const carryForwardLocation = explicitLocation ?? (shouldCarrySessionDisease ? sessionLocation : null);

  const lowerMessage = userMessage.toLowerCase();
  const mentionsDisease = carryForwardDisease
    ? lowerMessage.includes(carryForwardDisease.toLowerCase())
    : false;

  const resolvedStandaloneQuestion =
    carryForwardDisease && !mentionsDisease
      ? `${userMessage} in the context of ${carryForwardDisease}`
      : userMessage;

  return followUpResolutionResultSchema.parse({
    resolvedStandaloneQuestion,
    carryForwardDisease,
    carryForwardLocation,
    needsFreshRetrieval: !isLikelyAcknowledgement(userMessage),
  });
};

export const parseUserIntentFallback = (input: ParseIntentFallbackInput): QueryIntentResult => {
  const additionalQuery = sanitizeText(input.structuredInput?.additionalQuery);
  const analysisText = [input.resolvedStandaloneQuestion, additionalQuery].filter(Boolean).join(' ');
  const structuredDisease = sanitizeText(input.structuredInput?.disease);
  const disease =
    structuredDisease ??
    sanitizeText(input.carryForwardDisease) ??
    detectDiseaseFromText(analysisText);

  const normalizedDisease = disease ? normalizeAcronyms(disease) : null;
  const topic = detectTopic(analysisText);
  const intent = detectIntent(analysisText);
  const { needsPublications, needsTrials } = detectSourceNeeds(analysisText);

  return {
    normalizedDisease,
    intent,
    topic,
    needsPublications,
    needsTrials,
    recencyPreference: detectRecencyPreference(analysisText),
  };
};

export const expandQueriesFallback = (input: ExpandQueriesFallbackInput): QueryExpansionResult => {
  const question = normalizeAcronyms(input.resolvedStandaloneQuestion);
  const disease = input.intentResult.normalizedDisease;
  const topic = input.intentResult.topic;
  const queries: string[] = [];

  addQuery(queries, question);

  if (disease) {
    addQuery(queries, `${disease} ${topic ?? 'research evidence'}`);
  }

  if (input.intentResult.needsPublications) {
    addQuery(queries, `${disease ?? question} systematic review`);
    addQuery(queries, `${disease ?? question} latest publication`);
    addQuery(queries, `${disease ?? question} evidence summary`);
  }

  if (input.intentResult.needsTrials) {
    addQuery(queries, `${disease ?? question} clinical trial`);
    addQuery(queries, `${disease ?? question} recruiting study`);
  }

  if (input.intentResult.recencyPreference === 'high') {
    addQuery(queries, `${disease ?? question} latest 2024 2025 treatment study`);
  }

  if (input.location) {
    addQuery(queries, `${disease ?? question} clinical trial ${input.location}`);
  }

  if (topic === 'safety and interactions') {
    addQuery(queries, `${question} safety study`);
    addQuery(queries, `${question} adverse effects`);
  }

  return queryExpansionResultSchema.parse({
    ...input.intentResult,
    expandedQueries: limitQueries(unique(queries)),
  });
};
