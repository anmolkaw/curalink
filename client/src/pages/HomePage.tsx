import { ChatInput } from '../components/chat/ChatInput';
import { ChatPanel } from '../components/chat/ChatPanel';
import { Sidebar } from '../components/layout/Sidebar';
import { DisclaimerBanner } from '../components/ui/DisclaimerBanner';
import { useChatSession } from '../hooks/useChatSession';

export const HomePage = () => {
  const {
    activeSessionId,
    error,
    formValues,
    isBootstrapping,
    isHistoryLoading,
    isSending,
    isStarting,
    messages,
    sessionSummary,
    updateFormField,
    createNewSession,
    submitMessage,
  } = useChatSession();

  return (
    <div className="min-h-screen px-4 py-6 lg:px-8 lg:py-6">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 lg:h-[calc(100vh-3rem)] lg:flex-row">
        <Sidebar
          values={formValues}
          isStarting={isStarting}
          activeSessionId={activeSessionId}
          sessionSummary={sessionSummary}
          onFieldChange={updateFormField}
          onStartSession={createNewSession}
        />

        <main className="flex min-h-[70vh] flex-1 flex-col gap-3">
          <DisclaimerBanner />

          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-clinical-100 bg-white/80 px-3 py-2 text-xs text-clinical-800">
            <span className="font-semibold">Session:</span>
            <span className="font-mono text-[11px] text-slate-600">{activeSessionId ?? 'Not started'}</span>
            {isBootstrapping ? (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">Restoring...</span>
            ) : null}
            {isHistoryLoading ? (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">Loading history...</span>
            ) : null}
            {isSending ? (
              <span className="rounded-full bg-clinical-100 px-2 py-0.5 text-clinical-700">Generating answer...</span>
            ) : null}
          </div>

          {error ? (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
          ) : null}

          <section className="min-h-0 flex-1">
            <ChatPanel
              messages={messages}
              isSending={isSending}
              isHistoryLoading={isHistoryLoading}
              onPromptSelect={submitMessage}
            />
          </section>

          <ChatInput
            disabled={isStarting || isBootstrapping}
            isLoading={isSending}
            onSend={async (value) => {
              await submitMessage(value);
            }}
          />
        </main>
      </div>
    </div>
  );
};
