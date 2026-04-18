import type { StructuredFormValues } from '../../types/chat';
import { StructuredQueryForm } from '../form/StructuredQueryForm';

interface SidebarProps {
  values: StructuredFormValues;
  isStarting: boolean;
  activeSessionId: string | null;
  sessionSummary: {
    patientName?: string;
    diseaseContext?: string;
    location?: string;
  };
  onFieldChange: (field: keyof StructuredFormValues, value: string) => void;
  onStartSession: () => Promise<void>;
}

export const Sidebar = ({
  values,
  isStarting,
  activeSessionId,
  sessionSummary,
  onFieldChange,
  onStartSession,
}: SidebarProps) => {
  return (
    <aside className="w-full max-w-sm rounded-2xl border border-clinical-100 bg-white/90 p-5 shadow-panel animate-fadeIn lg:h-[calc(100vh-3rem)] lg:overflow-y-auto">
      <div className="mb-6 border-b border-clinical-100 pb-4">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-clinical-500">CuraLink</p>
        <h1 className="serif-heading mt-2 text-3xl font-semibold text-clinical-900">AI Medical Research Assistant</h1>
        <p className="mt-2 text-sm text-clinical-700/80">
          Session-aware, evidence-grounded research support for publications and clinical trials.
        </p>
      </div>

      {activeSessionId ? (
        <div className="mb-4 rounded-xl border border-clinical-100 bg-clinical-50/70 p-3 text-xs text-clinical-900">
          <p className="font-semibold uppercase tracking-wide text-clinical-700">Current Session</p>
          <p className="mt-1 break-all text-[11px] text-slate-600">{activeSessionId}</p>

          <div className="mt-2 space-y-1">
            <p>
              <span className="font-semibold">Patient:</span> {sessionSummary.patientName || 'Not specified'}
            </p>
            <p>
              <span className="font-semibold">Disease:</span> {sessionSummary.diseaseContext || 'Not specified'}
            </p>
            <p>
              <span className="font-semibold">Location:</span> {sessionSummary.location || 'Not specified'}
            </p>
          </div>
        </div>
      ) : null}

      <StructuredQueryForm
        values={values}
        isStarting={isStarting}
        onFieldChange={onFieldChange}
        onStartSession={onStartSession}
      />
    </aside>
  );
};
