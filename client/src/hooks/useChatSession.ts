import { useCallback, useEffect, useMemo, useState } from 'react';

import { fetchChatHistory, sendChatMessage, startChatSession } from '../api/chat';
import type {
  ChatMessage,
  FinalChatResponse,
  StructuredFormValues,
  StructuredInput,
} from '../types/chat';

const SESSION_ID_STORAGE_KEY = 'curalink:active-session-id';
const SESSION_SUMMARY_STORAGE_KEY = 'curalink:active-session-summary';

const initialFormValues: StructuredFormValues = {
  patientName: '',
  disease: '',
  additionalQuery: '',
  location: '',
};

interface SessionSummary {
  patientName?: string;
  diseaseContext?: string;
  location?: string;
}

const isBrowser = typeof window !== 'undefined';

const buildStructuredInput = (formValues: StructuredFormValues): StructuredInput => ({
  disease: formValues.disease || undefined,
  additionalQuery: formValues.additionalQuery || undefined,
  location: formValues.location || undefined,
});

const buildFallbackAssistantMessage = (sessionId: string, response: FinalChatResponse): ChatMessage => {
  return {
    _id: `assistant-${Date.now()}`,
    sessionId,
    role: 'assistant',
    content: response.answer.conditionOverview,
    answerPayload: {
      type: 'final_structured_answer',
      payload: response,
    },
    createdAt: new Date().toISOString(),
  };
};

const buildFallbackUserMessage = (
  sessionId: string,
  content: string,
  structuredInput: StructuredInput,
): ChatMessage => {
  return {
    _id: `user-${Date.now()}`,
    sessionId,
    role: 'user',
    content,
    structuredInput,
    createdAt: new Date().toISOString(),
  };
};

const loadSessionSummary = (): SessionSummary => {
  if (!isBrowser) {
    return {};
  }

  const raw = window.localStorage.getItem(SESSION_SUMMARY_STORAGE_KEY);

  if (!raw) {
    return {};
  }

  try {
    const parsed = JSON.parse(raw) as SessionSummary;
    return parsed ?? {};
  } catch {
    return {};
  }
};

const persistSession = (sessionId: string, summary: SessionSummary): void => {
  if (!isBrowser) {
    return;
  }

  window.localStorage.setItem(SESSION_ID_STORAGE_KEY, sessionId);
  window.localStorage.setItem(SESSION_SUMMARY_STORAGE_KEY, JSON.stringify(summary));
};

const clearPersistedSession = (): void => {
  if (!isBrowser) {
    return;
  }

  window.localStorage.removeItem(SESSION_ID_STORAGE_KEY);
  window.localStorage.removeItem(SESSION_SUMMARY_STORAGE_KEY);
};

export const useChatSession = () => {
  const [formValues, setFormValues] = useState<StructuredFormValues>(initialFormValues);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [sessionSummary, setSessionSummary] = useState<SessionSummary>({});
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isStarting, setIsStarting] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const hasSession = useMemo(() => Boolean(activeSessionId), [activeSessionId]);

  const updateFormField = useCallback((field: keyof StructuredFormValues, value: string) => {
    setFormValues((previous) => ({
      ...previous,
      [field]: value,
    }));
  }, []);

  const hydrateHistory = useCallback(async (sessionId: string): Promise<ChatMessage[]> => {
    setIsHistoryLoading(true);

    try {
      const history = await fetchChatHistory(sessionId);
      setMessages(history.messages);
      return history.messages;
    } finally {
      setIsHistoryLoading(false);
    }
  }, []);

  const updateSessionState = useCallback((sessionId: string, summary: SessionSummary) => {
    setActiveSessionId(sessionId);
    setSessionSummary(summary);
    persistSession(sessionId, summary);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const bootstrap = async () => {
      if (!isBrowser) {
        setIsBootstrapping(false);
        return;
      }

      const storedSessionId = window.localStorage.getItem(SESSION_ID_STORAGE_KEY);
      const storedSummary = loadSessionSummary();

      if (!storedSessionId) {
        if (!cancelled) {
          setIsBootstrapping(false);
        }
        return;
      }

      if (!cancelled) {
        setActiveSessionId(storedSessionId);
        setSessionSummary(storedSummary);
      }

      try {
        await hydrateHistory(storedSessionId);
      } catch {
        if (!cancelled) {
          setError('Unable to restore previous session history. Start a new session to continue.');
        }
      } finally {
        if (!cancelled) {
          setIsBootstrapping(false);
        }
      }
    };

    void bootstrap();

    return () => {
      cancelled = true;
    };
  }, [hydrateHistory]);

  const createNewSession = useCallback(async () => {
    setIsStarting(true);
    setError(null);

    try {
      const response = await startChatSession({
        patientName: formValues.patientName || undefined,
        diseaseContext: formValues.disease || undefined,
        location: formValues.location || undefined,
        activeTopics: formValues.disease ? [formValues.disease] : [],
      });

      const summary: SessionSummary = {
        patientName: response.session.patientName || formValues.patientName || undefined,
        diseaseContext: response.session.diseaseContext || formValues.disease || undefined,
        location: response.session.location || formValues.location || undefined,
      };

      setMessages([]);
      updateSessionState(response.session.sessionId, summary);
      await hydrateHistory(response.session.sessionId);
    } catch {
      setError('Unable to start a new chat session. Please try again.');
    } finally {
      setIsStarting(false);
    }
  }, [formValues.disease, formValues.location, formValues.patientName, hydrateHistory, updateSessionState]);

  const ensureSession = useCallback(async (): Promise<string> => {
    if (activeSessionId) {
      return activeSessionId;
    }

    const response = await startChatSession({
      patientName: formValues.patientName || undefined,
      diseaseContext: formValues.disease || undefined,
      location: formValues.location || undefined,
      activeTopics: formValues.disease ? [formValues.disease] : [],
    });

    const summary: SessionSummary = {
      patientName: response.session.patientName || formValues.patientName || undefined,
      diseaseContext: response.session.diseaseContext || formValues.disease || undefined,
      location: response.session.location || formValues.location || undefined,
    };

    updateSessionState(response.session.sessionId, summary);
    return response.session.sessionId;
  }, [activeSessionId, formValues.disease, formValues.location, formValues.patientName, updateSessionState]);

  const submitMessage = useCallback(
    async (content: string) => {
      const trimmed = content.trim();

      if (!trimmed) {
        return;
      }

      setError(null);
      setIsSending(true);

      const structuredInput = buildStructuredInput(formValues);

      try {
        const sessionId = await ensureSession();

        const response = await sendChatMessage({
          sessionId,
          content: trimmed,
          structuredInput,
        });

        const nextSummary: SessionSummary = {
          patientName: sessionSummary.patientName || formValues.patientName || undefined,
          diseaseContext:
            response.queryUnderstanding.normalizedDisease || sessionSummary.diseaseContext || formValues.disease || undefined,
          location: formValues.location || sessionSummary.location || undefined,
        };

        updateSessionState(response.sessionId, nextSummary);

        try {
          await hydrateHistory(response.sessionId);
        } catch {
          setMessages((previous) => [
            ...previous,
            buildFallbackUserMessage(response.sessionId, trimmed, structuredInput),
            buildFallbackAssistantMessage(response.sessionId, response),
          ]);
        }
      } catch {
        setError('Unable to send message right now. Please retry in a moment.');
      } finally {
        setIsSending(false);
      }
    },
    [ensureSession, formValues, hydrateHistory, sessionSummary, updateSessionState],
  );

  const clearSession = useCallback(() => {
    setActiveSessionId(null);
    setSessionSummary({});
    setMessages([]);
    clearPersistedSession();
  }, []);

  return {
    activeSessionId,
    error,
    formValues,
    hasSession,
    isBootstrapping,
    isHistoryLoading,
    isSending,
    isStarting,
    messages,
    sessionSummary,
    updateFormField,
    createNewSession,
    clearSession,
    submitMessage,
  };
};
