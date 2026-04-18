import { env } from '../../config/env';
import type { RankedPublicationCandidate } from './scorePublications';
import type { RankedTrialCandidate } from './scoreTrials';

interface SelectionInput {
  intent: string;
  needsPublications: boolean;
  needsTrials: boolean;
  rankedPublications: RankedPublicationCandidate[];
  rankedTrials: RankedTrialCandidate[];
}

interface SelectionOutput {
  publications: RankedPublicationCandidate[];
  trials: RankedTrialCandidate[];
}

const isTrialsHeavyIntent = (intent: string): boolean => {
  return intent === 'clinical_trials_lookup';
};

const isResearchHeavyIntent = (intent: string): boolean => {
  return intent === 'research_landscape';
};

export const selectTopResults = (input: SelectionInput): SelectionOutput => {
  const maxPublicationsDefault = env.MAX_SELECTED_PUBLICATIONS;
  const maxTrialsDefault = env.MAX_SELECTED_TRIALS;

  let maxPublications = maxPublicationsDefault;
  let maxTrials = maxTrialsDefault;

  if (isTrialsHeavyIntent(input.intent) || (input.needsTrials && !input.needsPublications)) {
    maxPublications = Math.min(2, maxPublicationsDefault);
    maxTrials = maxTrialsDefault;
  } else if (isResearchHeavyIntent(input.intent) || (input.needsPublications && !input.needsTrials)) {
    maxPublications = maxPublicationsDefault;
    maxTrials = Math.min(2, maxTrialsDefault);
  }

  const publications = input.needsPublications
    ? input.rankedPublications.slice(0, maxPublications)
    : [];
  const trials = input.needsTrials ? input.rankedTrials.slice(0, maxTrials) : [];

  return { publications, trials };
};
