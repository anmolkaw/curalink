import type { StructuredInput } from '../../types/chat';
import type { FollowUpResolutionResult } from '../../types/queryUnderstanding';
import { followUpResolutionResultSchema } from '../../types/queryUnderstanding';
import { ollamaService } from '../llm/ollama.service';
import { resolveFollowUpFallback } from './fallbackExpander';

interface ResolveFollowUpInput {
  userMessage: string;
  structuredInput?: StructuredInput;
  sessionDiseaseContext?: string | null;
  sessionLocation?: string | null;
  lastUserMessage?: string | null;
}

const sanitize = (value: string | null | undefined): string | null => {
  if (!value) {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

export const resolveFollowUp = async (
  input: ResolveFollowUpInput,
): Promise<FollowUpResolutionResult> => {
  try {
    const llmResult = await ollamaService.resolveFollowUp({
      userMessage: input.userMessage,
      sessionDiseaseContext: sanitize(input.sessionDiseaseContext),
      sessionLocation: sanitize(input.sessionLocation),
      structuredDisease: sanitize(input.structuredInput?.disease),
      structuredLocation: sanitize(input.structuredInput?.location),
      lastUserMessage: sanitize(input.lastUserMessage),
    });

    return followUpResolutionResultSchema.parse(llmResult);
  } catch {
    return resolveFollowUpFallback({
      userMessage: input.userMessage,
      structuredInput: input.structuredInput,
      sessionDiseaseContext: input.sessionDiseaseContext,
      sessionLocation: input.sessionLocation,
    });
  }
};
