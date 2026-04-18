import { z } from 'zod';

import type { NormalizedTrial } from '../../types/retrieval';
import { sanitizeText, uniqueStrings } from './helpers';
import { fetchJson } from './http';

const CLINICAL_TRIALS_ENDPOINT = 'https://clinicaltrials.gov/api/v2/studies';

const clinicalTrialsResponseSchema = z.object({
  studies: z.array(z.unknown()).default([]),
});

const clinicalTrialStudySchema = z
  .object({
    protocolSection: z
      .object({
        identificationModule: z
          .object({
            nctId: z.string().optional(),
            briefTitle: z.string().optional(),
            officialTitle: z.string().optional(),
          })
          .optional(),
        statusModule: z
          .object({
            overallStatus: z.string().optional(),
            startDateStruct: z
              .object({
                date: z.string().optional(),
              })
              .optional(),
            completionDateStruct: z
              .object({
                date: z.string().optional(),
              })
              .optional(),
          })
          .optional(),
        conditionsModule: z
          .object({
            conditions: z.array(z.string()).optional(),
          })
          .optional(),
        armsInterventionsModule: z
          .object({
            interventions: z
              .array(
                z.object({
                  name: z.string().optional(),
                }),
              )
              .optional(),
          })
          .optional(),
        designModule: z
          .object({
            phases: z.array(z.string()).optional(),
            studyType: z.string().optional(),
          })
          .optional(),
        contactsLocationsModule: z
          .object({
            locations: z
              .array(
                z.object({
                  facility: z.string().optional(),
                  city: z.string().optional(),
                  state: z.string().optional(),
                  country: z.string().optional(),
                }),
              )
              .optional(),
          })
          .optional(),
      })
      .optional(),
  })
  .passthrough();

const normalizeLocationLabel = (location: {
  facility?: string;
  city?: string;
  state?: string;
  country?: string;
}): string | undefined => {
  const parts = uniqueStrings([
    sanitizeText(location.facility),
    sanitizeText(location.city),
    sanitizeText(location.state),
    sanitizeText(location.country),
  ]);

  if (parts.length === 0) {
    return undefined;
  }

  return parts.join(', ');
};

export const fetchClinicalTrials = async (query: string, limit: number): Promise<NormalizedTrial[]> => {
  const params = new URLSearchParams({
    'query.term': query,
    pageSize: String(limit),
    countTotal: 'true',
  });

  const response = await fetchJson<unknown>(`${CLINICAL_TRIALS_ENDPOINT}?${params.toString()}`);
  const parsedResponse = clinicalTrialsResponseSchema.parse(response);

  return parsedResponse.studies.flatMap((rawStudy, index) => {
    const parsedStudy = clinicalTrialStudySchema.safeParse(rawStudy);

    if (!parsedStudy.success) {
      return [];
    }

    const study = parsedStudy.data;
    const protocolSection = study.protocolSection;

    const nctId = sanitizeText(protocolSection?.identificationModule?.nctId);
    const title = sanitizeText(
      protocolSection?.identificationModule?.briefTitle ??
        protocolSection?.identificationModule?.officialTitle,
    );

    if (!title) {
      return [];
    }

    const phases = uniqueStrings(
      (protocolSection?.designModule?.phases ?? []).map((phase) => sanitizeText(phase)),
    );

    const locations = uniqueStrings(
      (protocolSection?.contactsLocationsModule?.locations ?? []).map(normalizeLocationLabel),
    );

    const trial: NormalizedTrial = {
      source: 'clinicalTrials',
      sourceId: nctId ?? `clinical-trial-${index + 1}`,
      nctId,
      title,
      status: sanitizeText(protocolSection?.statusModule?.overallStatus),
      conditions: uniqueStrings(
        (protocolSection?.conditionsModule?.conditions ?? []).map((condition) =>
          sanitizeText(condition),
        ),
      ),
      interventions: uniqueStrings(
        (protocolSection?.armsInterventionsModule?.interventions ?? []).map((intervention) =>
          sanitizeText(intervention.name),
        ),
      ),
      locations,
      phase: phases.length > 0 ? phases.join(', ') : undefined,
      studyType: sanitizeText(protocolSection?.designModule?.studyType),
      startDate: sanitizeText(protocolSection?.statusModule?.startDateStruct?.date),
      completionDate: sanitizeText(protocolSection?.statusModule?.completionDateStruct?.date),
      url: nctId ? `https://clinicaltrials.gov/study/${nctId}` : undefined,
    };

    return [trial];
  });
};
