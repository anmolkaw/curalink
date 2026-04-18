import type { TrialSource } from '../../types/chat';

interface TrialCardProps {
  trial: TrialSource;
}

const statusTone = (status: string | undefined): string => {
  const normalized = (status ?? '').toLowerCase();

  if (normalized.includes('recruit')) {
    return 'bg-emerald-100 text-emerald-700';
  }

  if (normalized.includes('active')) {
    return 'bg-sky-100 text-sky-700';
  }

  if (normalized.includes('completed')) {
    return 'bg-slate-100 text-slate-700';
  }

  return 'bg-amber-100 text-amber-700';
};

const scoreLabel = (score: number): string => `${Math.round(score * 100)}%`;

const toConditionPreview = (snippet: string | undefined): string => {
  if (!snippet) {
    return 'Condition and intervention details are available in the linked study record.';
  }

  return snippet;
};

const toLocationPreview = (snippet: string | undefined): string => {
  if (!snippet) {
    return 'Location details not included in selected summary fields.';
  }

  const locationMatch = snippet.match(/\b(?:in|at)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*(?:,\s*[A-Z]{2})?)/);

  if (!locationMatch) {
    return 'Location details available in full trial listing.';
  }

  return locationMatch[1];
};

export const TrialCard = ({ trial }: TrialCardProps) => {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-clinical-100 px-2 py-0.5 text-xs font-semibold text-clinical-700">
          {trial.citationLabel}
        </span>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
          {trial.source}
        </span>
        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${statusTone(trial.status)}`}>
          {trial.status ?? 'Status Unspecified'}
        </span>
      </div>

      <h4 className="mt-3 text-sm font-semibold text-slate-900">{trial.title}</h4>

      <div className="mt-3 space-y-2 text-xs text-slate-700">
        <p>
          <span className="font-semibold text-slate-900">Condition / Intervention Preview:</span>{' '}
          {toConditionPreview(trial.rawSnippet)}
        </p>
        <p>
          <span className="font-semibold text-slate-900">Location Preview:</span> {toLocationPreview(trial.rawSnippet)}
        </p>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-slate-500">Relevance score: {scoreLabel(trial.scores.final)}</p>

        {trial.url ? (
          <a
            href={trial.url}
            target="_blank"
            rel="noreferrer"
            className="rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Open Trial
          </a>
        ) : null}
      </div>
    </article>
  );
};
