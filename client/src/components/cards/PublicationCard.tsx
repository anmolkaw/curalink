import type { PublicationSource } from '../../types/chat';

interface PublicationCardProps {
  publication: PublicationSource;
}

const scoreLabel = (score: number): string => `${Math.round(score * 100)}%`;

export const PublicationCard = ({ publication }: PublicationCardProps) => {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-clinical-100 px-2 py-0.5 text-xs font-semibold text-clinical-700">
          {publication.citationLabel}
        </span>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
          {publication.source}
        </span>
        {publication.year ? (
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
            {publication.year}
          </span>
        ) : null}
      </div>

      <h4 className="mt-3 text-sm font-semibold text-slate-900">{publication.title}</h4>

      {publication.authors.length > 0 ? (
        <p className="mt-1 text-xs text-slate-600">{publication.authors.slice(0, 5).join(', ')}</p>
      ) : null}

      {publication.rawSnippet ? (
        <p className="mt-3 rounded-md border border-clinical-100 bg-clinical-50/70 px-3 py-2 text-xs leading-relaxed text-clinical-900">
          {publication.rawSnippet}
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-slate-500">Relevance score: {scoreLabel(publication.scores.final)}</p>

        {publication.url ? (
          <a
            href={publication.url}
            target="_blank"
            rel="noreferrer"
            className="rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Open Source
          </a>
        ) : null}
      </div>
    </article>
  );
};
