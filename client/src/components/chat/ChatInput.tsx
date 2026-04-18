import { useState } from 'react';

interface ChatInputProps {
  disabled?: boolean;
  isLoading?: boolean;
  onSend: (value: string) => Promise<void>;
}

export const ChatInput = ({ disabled, isLoading, onSend }: ChatInputProps) => {
  const [draft, setDraft] = useState('');

  const submit = async () => {
    const value = draft.trim();
    if (!value || disabled || isLoading) {
      return;
    }

    setDraft('');
    await onSend(value);
  };

  const blocked = disabled || isLoading;

  return (
    <div className="rounded-2xl border border-clinical-100 bg-white/95 p-3 shadow-panel">
      <div className="flex items-end gap-2">
        <textarea
          className="min-h-14 w-full resize-none rounded-xl border border-clinical-100 px-3 py-2 text-sm text-clinical-900 focus:border-clinical-300 focus:outline-none focus:ring-2 focus:ring-clinical-100"
          value={draft}
          disabled={blocked}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              void submit();
            }
          }}
          placeholder="Ask a medical research question or a follow-up..."
        />
        <button
          type="button"
          disabled={blocked || !draft.trim()}
          onClick={() => {
            void submit();
          }}
          className="h-11 rounded-xl bg-clinical-500 px-4 text-sm font-semibold text-white transition hover:bg-clinical-700 disabled:cursor-not-allowed disabled:bg-clinical-300"
        >
          {isLoading ? 'Analyzing...' : 'Send'}
        </button>
      </div>
      <p className="mt-2 text-[11px] text-slate-500">
        Responses are grounded in retrieved publications and clinical trial sources.
      </p>
    </div>
  );
};
