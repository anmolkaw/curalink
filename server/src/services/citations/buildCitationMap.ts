import type { SelectedPublicationSource, SelectedTrialSource } from '../../types/answer';
import type { RankedPublicationCandidate } from '../ranking/scorePublications';
import type { RankedTrialCandidate } from '../ranking/scoreTrials';

interface CitationMapOutput {
  publications: SelectedPublicationSource[];
  trials: SelectedTrialSource[];
}

const publicationSourceLabel = (source: 'pubmed' | 'openalex'): string => {
  if (source === 'pubmed') {
    return 'PubMed';
  }

  return 'OpenAlex';
};

export const buildCitationMap = (
  selectedPublications: RankedPublicationCandidate[],
  selectedTrials: RankedTrialCandidate[],
): CitationMapOutput => {
  const publications = selectedPublications.map((candidate, index) => ({
    citationLabel: `P${index + 1}` as const,
    id: candidate.item.sourceId,
    title: candidate.item.title,
    authors: candidate.item.authors,
    year: candidate.item.year,
    source: publicationSourceLabel(candidate.item.source),
    url: candidate.item.url,
    rawSnippet: candidate.rawSnippet,
    scores: candidate.scores,
  }));

  const trials = selectedTrials.map((candidate, index) => ({
    citationLabel: `T${index + 1}` as const,
    id: candidate.item.sourceId,
    title: candidate.item.title,
    status: candidate.item.status,
    source: 'ClinicalTrials.gov',
    url: candidate.item.url,
    rawSnippet: candidate.rawSnippet,
    scores: candidate.scores,
  }));

  return {
    publications,
    trials,
  };
};
