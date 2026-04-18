import { useMemo, useState } from 'react';

import type { FinalChatResponse, PublicationSource, TrialSource } from '../../types/chat';
import { PublicationCard } from '../cards/PublicationCard';
import { TrialCard } from '../cards/TrialCard';

type AnswerTab = 'summary' | 'publications' | 'trials' | 'sources';

interface AssistantAnswerCardProps {
  response: FinalChatResponse;
}

const tabClassName = (isActive: boolean): string => {
  return isActive
    ? 'rounded-md bg-clinical-500 px-3 py-1.5 text-xs font-semibold text-white'
    : 'rounded-md bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-200';
};

const SourceList = ({ publications, trials }: { publications: PublicationSource[]; trials: TrialSource[] }) => {
  const allSources = [...publications, ...trials];

  if (allSources.length === 0) {
    return <p className="text-sm text-slate-600">No sources were selected for this answer.</p>;
  }

  return (
    <div className="space-y-3">
      {allSources.map((source) => (
        <article key={`${source.citationLabel}-${source.id}`} className="rounded-xl border border-slate-200 bg-white p-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-clinical-100 px-2 py-0.5 text-xs font-semibold text-clinical-700">
              {source.citationLabel}
            </span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
              {source.source}
            </span>
          </div>

          <p className="mt-2 text-sm font-semibold text-slate-900">{source.title}</p>

          {'authors' in source && source.authors.length > 0 ? (
            <p className="mt-1 text-xs text-slate-600">
              {source.authors.slice(0, 6).join(', ')}
              {source.year ? ` • ${source.year}` : ''}
            </p>
          ) : null}

          {'status' in source && source.status ? (
            <p className="mt-1 text-xs text-slate-600">Status: {source.status}</p>
          ) : null}

          {source.rawSnippet ? (
            <p className="mt-2 rounded-md border border-clinical-100 bg-clinical-50/70 px-3 py-2 text-xs leading-relaxed text-clinical-900">
              {source.rawSnippet}
            </p>
          ) : null}

          {source.url ? (
            <a
              href={source.url}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-block rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Open Source
            </a>
          ) : null}
        </article>
      ))}
    </div>
  );
};

export const AssistantAnswerCard = ({ response }: AssistantAnswerCardProps) => {
  const [activeTab, setActiveTab] = useState<AnswerTab>('summary');

  const tabs = useMemo(
    () => [
      { id: 'summary' as const, label: 'Summary' },
      { id: 'publications' as const, label: `Publications (${response.sources.publications.length})` },
      { id: 'trials' as const, label: `Clinical Trials (${response.sources.trials.length})` },
      { id: 'sources' as const, label: 'Sources' },
    ],
    [response.sources.publications.length, response.sources.trials.length],
  );

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <header className="border-b border-slate-100 pb-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-clinical-600">Assistant</p>
        <h3 className="mt-1 text-base font-semibold text-slate-900">Structured Research Response</h3>

        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">
            Intent: {response.queryUnderstanding.intent}
          </span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">
            Cache: {response.meta.cacheHit ? 'Hit' : 'Miss'}
          </span>
          {response.meta.errors.length > 0 ? (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-800">
              Partial source errors: {response.meta.errors.length}
            </span>
          ) : null}
        </div>
      </header>

      <div className="mt-3 flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={tabClassName(activeTab === tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <section className="mt-4">
        {activeTab === 'summary' ? (
          <div className="space-y-4 text-sm text-slate-800">
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wide text-clinical-700">Condition Overview</h4>
              <p className="mt-1 leading-relaxed">{response.answer.conditionOverview}</p>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wide text-clinical-700">Research Insights</h4>
              {response.answer.researchInsights.length > 0 ? (
                <ul className="mt-2 space-y-2">
                  {response.answer.researchInsights.map((insight, index) => (
                    <li key={`insight-${index}`} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                      <p>{insight.claim}</p>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {insight.supportingSourceIds.map((sourceId) => (
                          <span
                            key={`${index}-${sourceId}`}
                            className="rounded-full bg-clinical-100 px-2 py-0.5 text-[11px] font-semibold text-clinical-700"
                          >
                            {sourceId}
                          </span>
                        ))}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-slate-600">No explicit insights were extracted in this response.</p>
              )}
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wide text-clinical-700">Clinical Trials</h4>
              {response.answer.clinicalTrials.length > 0 ? (
                <ul className="mt-2 space-y-2">
                  {response.answer.clinicalTrials.map((trial) => (
                    <li key={trial.trialId} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                      <p className="font-semibold text-slate-900">{trial.trialId}</p>
                      <p className="mt-1 text-sm text-slate-700">{trial.whyRelevant}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-slate-600">No specific trial highlights were returned.</p>
              )}
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wide text-clinical-700">Personalized Notes</h4>
              {response.answer.personalizedNotes.length > 0 ? (
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {response.answer.personalizedNotes.map((note, index) => (
                    <li key={`note-${index}`}>{note}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-slate-600">No personalized notes were provided.</p>
              )}
            </div>

            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-amber-800">Safety Note</h4>
              <p className="mt-1 text-sm text-amber-900">{response.answer.safetyNote}</p>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wide text-clinical-700">Limitations</h4>
              {response.answer.limitations.length > 0 ? (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-700">
                  {response.answer.limitations.map((limitation, index) => (
                    <li key={`limitation-${index}`}>{limitation}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-slate-600">No explicit limitations were provided.</p>
              )}
            </div>

            {response.meta.errors.length > 0 ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-3">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-rose-700">Source Warnings</h4>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-rose-700">
                  {response.meta.errors.map((error, index) => (
                    <li key={`meta-error-${index}`}>{error}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}

        {activeTab === 'publications' ? (
          response.sources.publications.length > 0 ? (
            <div className="space-y-3">
              {response.sources.publications.map((publication) => (
                <PublicationCard key={publication.citationLabel} publication={publication} />
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-600">No publication sources were selected for this response.</p>
          )
        ) : null}

        {activeTab === 'trials' ? (
          response.sources.trials.length > 0 ? (
            <div className="space-y-3">
              {response.sources.trials.map((trial) => (
                <TrialCard key={trial.citationLabel} trial={trial} />
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-600">No clinical trial sources were selected for this response.</p>
          )
        ) : null}

        {activeTab === 'sources' ? (
          <SourceList publications={response.sources.publications} trials={response.sources.trials} />
        ) : null}
      </section>
    </article>
  );
};
