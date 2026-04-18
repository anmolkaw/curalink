import type { StructuredInput } from '../../types/chat';
import type { QueryIntentResult } from '../../types/queryUnderstanding';
import { queryIntentResultSchema } from '../../types/queryUnderstanding';
import { ollamaService } from '../llm/ollama.service';
import { parseUserIntentFallback } from './fallbackExpander';

interface ParseUserIntentInput {
  resolvedStandaloneQuestion: string;
  structuredInput?: StructuredInput;
  carryForwardDisease?: string | null;
  carryForwardLocation?: string | null;
}

const sanitize = (value: string | null | undefined): string | null => {
  if (!value) {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

export const parseUserIntent = async (input: ParseUserIntentInput): Promise<QueryIntentResult> => {
  const fallback = parseUserIntentFallback(input);

  try {
    const llmResult = await ollamaService.generateJson<QueryIntentResult>({
      schema: queryIntentResultSchema,
      prompt: [
        'Infer medical research intent from the question and context.',
        'Return exactly these keys:',
        '{"normalizedDisease": string|null, "intent": string, "topic": string|null, "needsPublications": boolean, "needsTrials": boolean, "recencyPreference": "high"|"medium"|"low"}',
        'Rules:',
        '- Keep intent concise but specific.',
        '- Disease should be normalized if identifiable.',
        '- needsPublications / needsTrials should reflect retrieval focus.',
        '- recencyPreference high only when user asks for latest/recent.',
        '',
        `resolvedStandaloneQuestion: ${JSON.stringify(input.resolvedStandaloneQuestion)}`,
        `structuredDisease: ${JSON.stringify(sanitize(input.structuredInput?.disease))}`,
        `structuredAdditionalQuery: ${JSON.stringify(sanitize(input.structuredInput?.additionalQuery))}`,
        `structuredLocation: ${JSON.stringify(sanitize(input.structuredInput?.location))}`,
        `carryForwardDisease: ${JSON.stringify(sanitize(input.carryForwardDisease))}`,
        `carryForwardLocation: ${JSON.stringify(sanitize(input.carryForwardLocation))}`,
      ].join('\n'),
    });

    return queryIntentResultSchema.parse({
      ...llmResult,
      normalizedDisease: llmResult.normalizedDisease ?? fallback.normalizedDisease,
      topic: llmResult.topic ?? fallback.topic,
    });
  } catch {
    return fallback;
  }
};
