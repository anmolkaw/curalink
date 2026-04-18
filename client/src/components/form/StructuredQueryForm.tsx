import type { StructuredFormValues } from '../../types/chat';

interface StructuredQueryFormProps {
  values: StructuredFormValues;
  isStarting: boolean;
  onFieldChange: (field: keyof StructuredFormValues, value: string) => void;
  onStartSession: () => Promise<void>;
}

const inputClassName =
  'w-full rounded-lg border border-clinical-100 bg-white px-3 py-2 text-sm text-clinical-900 shadow-sm transition focus:border-clinical-300 focus:outline-none focus:ring-2 focus:ring-clinical-100';

export const StructuredQueryForm = ({
  values,
  isStarting,
  onFieldChange,
  onStartSession,
}: StructuredQueryFormProps) => {
  return (
    <div className="space-y-4">
      <p className="rounded-lg border border-clinical-100 bg-clinical-50/70 px-3 py-2 text-xs text-clinical-800">
        Structured context is optional, but improves relevance and follow-up resolution quality.
      </p>

      <div>
        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-clinical-700">
          Patient Name
        </label>
        <input
          className={inputClassName}
          value={values.patientName}
          onChange={(event) => onFieldChange('patientName', event.target.value)}
          placeholder="e.g., Jane Doe"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-clinical-700">
          Disease
        </label>
        <input
          className={inputClassName}
          value={values.disease}
          onChange={(event) => onFieldChange('disease', event.target.value)}
          placeholder="e.g., Triple-negative breast cancer"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-clinical-700">
          Additional Query
        </label>
        <textarea
          className={`${inputClassName} min-h-20`}
          value={values.additionalQuery}
          onChange={(event) => onFieldChange('additionalQuery', event.target.value)}
          placeholder="e.g., focus on latest therapies or safety evidence"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-clinical-700">
          Location
        </label>
        <input
          className={inputClassName}
          value={values.location}
          onChange={(event) => onFieldChange('location', event.target.value)}
          placeholder="e.g., Boston, MA"
        />
      </div>

      <button
        type="button"
        onClick={() => {
          void onStartSession();
        }}
        disabled={isStarting}
        className="w-full rounded-lg bg-clinical-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-clinical-700 disabled:cursor-not-allowed disabled:bg-clinical-300"
      >
        {isStarting ? 'Starting Session...' : 'Start New Session'}
      </button>
    </div>
  );
};
