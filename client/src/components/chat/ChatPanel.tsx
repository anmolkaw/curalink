import { useEffect, useRef } from 'react';

import type { ChatMessage } from '../../types/chat';
import { getFinalResponseFromMessage } from '../../types/chat';
import { formatTime } from '../../utils/date';
import { EmptyStateCard } from '../cards/EmptyStateCard';
import { AssistantAnswerCard } from './AssistantAnswerCard';

interface ChatPanelProps {
  messages: ChatMessage[];
  isSending: boolean;
  isHistoryLoading: boolean;
  onPromptSelect: (prompt: string) => Promise<void>;
}

const roleLabel: Record<ChatMessage['role'], string> = {
  user: 'You',
  assistant: 'Assistant',
  system: 'System',
};

export const ChatPanel = ({ messages, isSending, isHistoryLoading, onPromptSelect }: ChatPanelProps) => {
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isSending, isHistoryLoading]);

  if (isHistoryLoading) {
    return (
      <div className="flex h-full min-h-64 items-center justify-center rounded-2xl border border-clinical-100 bg-white/90 p-8 shadow-panel">
        <div className="space-y-3 text-center">
          <p className="text-sm font-semibold text-clinical-700">Loading session history...</p>
          <p className="text-xs text-slate-500">Pulling previous user and assistant messages.</p>
        </div>
      </div>
    );
  }

  if (!messages.length) {
    return <EmptyStateCard onSelectPrompt={(prompt) => void onPromptSelect(prompt)} disabled={isSending} />;
  }

  return (
    <div className="h-full space-y-3 overflow-y-auto rounded-2xl border border-clinical-100 bg-white/90 p-4 shadow-panel">
      {messages.map((message, index) => {
        const isUser = message.role === 'user';
        const finalResponse = getFinalResponseFromMessage(message);

        if (!isUser && finalResponse) {
          return (
            <article
              key={String(message._id ?? `${message.role}-${index}`)}
              className="mr-auto w-full max-w-4xl space-y-1 rounded-xl border border-slate-200 bg-white p-3 shadow-sm animate-riseIn"
            >
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="font-semibold uppercase tracking-wide text-clinical-700/80">Assistant</span>
                <span>{formatTime(String(message.createdAt))}</span>
              </div>
              <AssistantAnswerCard response={finalResponse} />
            </article>
          );
        }

        return (
          <article
            key={String(message._id ?? `${message.role}-${index}`)}
            className={`max-w-3xl rounded-xl px-4 py-3 shadow-sm animate-riseIn ${
              isUser
                ? 'ml-auto border border-clinical-300 bg-clinical-50 text-clinical-900'
                : 'mr-auto border border-slate-200 bg-white text-slate-800'
            }`}
          >
            <div className="mb-1 flex items-center justify-between gap-4 text-xs">
              <span className="font-semibold uppercase tracking-wide text-clinical-700/80">
                {roleLabel[message.role]}
              </span>
              <span className="text-slate-500">{formatTime(String(message.createdAt))}</span>
            </div>
            <p className="whitespace-pre-wrap text-sm leading-relaxed">{message.content}</p>
          </article>
        );
      })}

      {isSending ? (
        <article className="mr-auto max-w-2xl rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 shadow-sm animate-riseIn">
          <p className="font-semibold text-clinical-700">Assistant is analyzing retrieved evidence...</p>
          <p className="mt-1 text-xs text-slate-500">Ranking publications and trials, then preparing a grounded summary.</p>
        </article>
      ) : null}

      <div ref={endRef} />
    </div>
  );
};
