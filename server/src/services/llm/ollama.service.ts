import { z } from 'zod';

import { env } from '../../config/env';
import type { FinalAnswer, SynthesisEvidenceInput } from '../../types/answer';
import { finalAnswerSchema, synthesisEvidenceInputSchema } from '../../types/answer';
import type { FollowUpResolutionResult, QueryExpansionResult } from '../../types/queryUnderstanding';
import {
  followUpResolutionResultSchema,
  queryExpansionResultSchema,
} from '../../types/queryUnderstanding';
import { AppError } from '../../utils/AppError';

interface GenerateJsonInput<T> {
  prompt: string;
  schema: z.ZodSchema<T>;
  temperature?: number;
  model?: string;
}

interface ExpandQueriesInput {
  resolvedStandaloneQuestion: string;
  normalizedDisease: string | null;
  intent: string;
  topic: string | null;
  needsPublications: boolean;
  needsTrials: boolean;
  recencyPreference: 'high' | 'medium' | 'low';
  location: string | null;
}

interface ResolveFollowUpInput {
  userMessage: string;
  sessionDiseaseContext: string | null;
  sessionLocation: string | null;
  structuredDisease: string | null;
  structuredLocation: string | null;
  lastUserMessage: string | null;
}

interface SynthesizeAnswerInput {
  evidence: SynthesisEvidenceInput;
}

interface OllamaGenerateResponse {
  response?: unknown;
}

class MalformedModelJsonError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MalformedModelJsonError';
  }
}

const isMalformedModelJsonError = (error: unknown): boolean => {
  return error instanceof MalformedModelJsonError;
};

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const cleanJsonText = (value: string): string => {
  const trimmed = value.trim();

  if (trimmed.startsWith('```')) {
    return trimmed.replace(/^```(?:json)?\s*/i, '').replace(/```$/, '').trim();
  }

  return trimmed;
};

const parseResponseJson = (value: unknown): unknown => {
  if (isRecord(value) || Array.isArray(value)) {
    return value;
  }

  if (typeof value !== 'string') {
    throw new MalformedModelJsonError('Ollama returned non-string JSON payload');
  }

  const cleaned = cleanJsonText(value);

  try {
    return JSON.parse(cleaned);
  } catch {
    throw new MalformedModelJsonError('Ollama returned malformed JSON output');
  }
};

const buildPrompt = (prompt: string): string => {
  return [
    'You are a medical research query parser.',
    'Return only valid JSON with no markdown, no prose, and no explanation.',
    'If uncertain, choose the most conservative medically relevant interpretation.',
    '',
    prompt,
  ].join('\n');
};

const callOllamaGenerate = async (
  model: string,
  prompt: string,
  temperature: number,
): Promise<unknown> => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), env.OLLAMA_TIMEOUT_MS);

  try {
    const response = await fetch(`${env.OLLAMA_BASE_URL}/api/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        prompt,
        stream: false,
        format: 'json',
        options: {
          temperature,
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new AppError('Ollama request failed', 502, {
        status: response.status,
        model,
      });
    }

    const data = (await response.json()) as OllamaGenerateResponse;

    if (data.response === undefined) {
      throw new MalformedModelJsonError('Ollama response missing `response` field');
    }

    return parseResponseJson(data.response);
  } catch (error) {
    if (error instanceof AppError || isMalformedModelJsonError(error)) {
      throw error;
    }

    if (error instanceof Error && error.name === 'AbortError') {
      throw new AppError('Ollama request timed out', 504, {
        timeoutMs: env.OLLAMA_TIMEOUT_MS,
        model,
      });
    }

    throw new AppError('Ollama request failed', 502, {
      model,
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  } finally {
    clearTimeout(timeout);
  }
};

export const generateJson = async <T>({
  prompt,
  schema,
  temperature = 0.1,
  model,
}: GenerateJsonInput<T>): Promise<T> => {
  const primaryModel = model ?? env.OLLAMA_MODEL;
  const models = [primaryModel, env.OLLAMA_FALLBACK_MODEL].filter(
    (candidate, index, list) => candidate && list.indexOf(candidate) === index,
  );

  const fullPrompt = buildPrompt(prompt);
  let lastError: unknown;

  for (const candidateModel of models) {
    let malformedRetries = 0;

    while (malformedRetries <= 1) {
      try {
        const rawJson = await callOllamaGenerate(candidateModel, fullPrompt, temperature);
        return schema.parse(rawJson);
      } catch (error) {
        lastError = error;

        if (error instanceof z.ZodError || isMalformedModelJsonError(error)) {
          if (malformedRetries < 1) {
            malformedRetries += 1;
            continue;
          }

          break;
        }

        break;
      }
    }
  }

  throw new AppError('Unable to generate structured JSON from Ollama', 502, {
    message: lastError instanceof Error ? lastError.message : 'Unknown error',
  });
};

export const expandQueries = async (input: ExpandQueriesInput): Promise<QueryExpansionResult> => {
  const prompt = [
    'Generate medically relevant search expansion JSON.',
    'Return exactly these keys:',
    '{"normalizedDisease": string|null, "intent": string, "topic": string|null, "needsPublications": boolean, "needsTrials": boolean, "recencyPreference": "high"|"medium"|"low", "expandedQueries": string[]}',
    'Rules:',
    '- expandedQueries length must be 3 to 8',
    '- keep expansions concise and research-focused',
    '- include disease context when available',
    '- avoid duplicate or noisy generic queries',
    '',
    `resolvedStandaloneQuestion: ${JSON.stringify(input.resolvedStandaloneQuestion)}`,
    `normalizedDisease: ${JSON.stringify(input.normalizedDisease)}`,
    `intent: ${JSON.stringify(input.intent)}`,
    `topic: ${JSON.stringify(input.topic)}`,
    `needsPublications: ${JSON.stringify(input.needsPublications)}`,
    `needsTrials: ${JSON.stringify(input.needsTrials)}`,
    `recencyPreference: ${JSON.stringify(input.recencyPreference)}`,
    `location: ${JSON.stringify(input.location)}`,
  ].join('\n');

  return generateJson({
    prompt,
    schema: queryExpansionResultSchema,
  });
};

export const resolveFollowUp = async (
  input: ResolveFollowUpInput,
): Promise<FollowUpResolutionResult> => {
  const prompt = [
    'Resolve whether this is a follow-up question using provided session context.',
    'Return exactly these keys:',
    '{"resolvedStandaloneQuestion": string, "carryForwardDisease": string|null, "carryForwardLocation": string|null, "needsFreshRetrieval": boolean}',
    'Rules:',
    '- If user question is vague and disease context is relevant, merge disease context into resolvedStandaloneQuestion.',
    '- If user clearly introduces a different disease/topic, do not force old context.',
    '- Keep resolvedStandaloneQuestion medically precise and concise.',
    '',
    `userMessage: ${JSON.stringify(input.userMessage)}`,
    `sessionDiseaseContext: ${JSON.stringify(input.sessionDiseaseContext)}`,
    `sessionLocation: ${JSON.stringify(input.sessionLocation)}`,
    `structuredDisease: ${JSON.stringify(input.structuredDisease)}`,
    `structuredLocation: ${JSON.stringify(input.structuredLocation)}`,
    `lastUserMessage: ${JSON.stringify(input.lastUserMessage)}`,
  ].join('\n');

  return generateJson({
    prompt,
    schema: followUpResolutionResultSchema,
  });
};

export const synthesizeAnswer = async (input: SynthesizeAnswerInput): Promise<FinalAnswer> => {
  const evidence = synthesisEvidenceInputSchema.parse(input.evidence);

  const prompt = [
    'Synthesize a grounded medical research summary strictly from provided evidence.',
    'Return exactly this JSON shape:',
    '{"conditionOverview": string, "researchInsights": [{"claim": string, "supportingSourceIds": string[]}], "clinicalTrials": [{"trialId": string, "whyRelevant": string}], "personalizedNotes": string[], "safetyNote": string, "limitations": string[]}',
    'Hard rules:',
    '- Use only provided evidence and citation labels.',
    '- Never diagnose or prescribe.',
    '- Keep wording cautious and evidence-based.',
    '- If evidence is weak or sparse, explicitly say so in limitations.',
    '- supportingSourceIds and trialId must reference provided citation labels only.',
    '',
    `resolvedStandaloneQuestion: ${JSON.stringify(evidence.resolvedStandaloneQuestion)}`,
    `normalizedDisease: ${JSON.stringify(evidence.normalizedDisease)}`,
    `intent: ${JSON.stringify(evidence.intent)}`,
    `topic: ${JSON.stringify(evidence.topic)}`,
    `recencyPreference: ${JSON.stringify(evidence.recencyPreference)}`,
    '',
    `publications: ${JSON.stringify(evidence.publications)}`,
    `trials: ${JSON.stringify(evidence.trials)}`,
  ].join('\n');

  return generateJson({
    prompt,
    schema: finalAnswerSchema,
    temperature: 0.05,
  });
};

export const ollamaService = {
  generateJson,
  expandQueries,
  resolveFollowUp,
  synthesizeAnswer,
};
