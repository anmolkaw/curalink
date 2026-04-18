interface EmptyStateCardProps {
  onSelectPrompt?: (prompt: string) => void;
  disabled?: boolean;
}

const examplePrompts = [
  'Latest treatment for lung cancer',
  'Clinical trials for diabetes',
  'Top researchers in Alzheimer\'s disease',
  'Recent studies on heart disease',
];

export const EmptyStateCard = ({ onSelectPrompt, disabled }: EmptyStateCardProps) => {
  return (
    <div className="flex h-full min-h-64 items-center justify-center rounded-2xl border border-clinical-100 bg-white/80 p-8 text-center shadow-panel animate-riseIn">
      <div className="max-w-xl space-y-4">
        <h2 className="serif-heading text-2xl font-semibold text-clinical-700">
          Ready for your research question
        </h2>
        <p className="text-clinical-700/80">
          Start a session from the sidebar, then ask a question to generate a grounded summary with
          publication and trial citations.
        </p>

        <div className="space-y-2 text-left">
          <p className="text-xs font-semibold uppercase tracking-wide text-clinical-700">Example Prompts</p>
          <div className="grid gap-2 md:grid-cols-2">
            {examplePrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={disabled}
                onClick={() => onSelectPrompt?.(prompt)}
                className="rounded-lg border border-clinical-100 bg-white px-3 py-2 text-left text-sm text-clinical-800 transition hover:border-clinical-300 hover:bg-clinical-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
