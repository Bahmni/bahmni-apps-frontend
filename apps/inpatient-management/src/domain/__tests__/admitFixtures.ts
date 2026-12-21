import type { EncounterConfig } from '../../services/encounterConfig/models';
import type { IpdDetails, VisitSummary } from '../../services/visit/models';

/** The visit and encounter types of the demo server (names to uuids). */
export const encounterConfigFixture = (
  overrides: Partial<EncounterConfig> = {},
): EncounterConfig => ({
  visitTypes: { IPD: 'ipd-uuid', OPD: 'opd-uuid' },
  encounterTypes: { ADMISSION: 'admission-uuid' },
  ...overrides,
});

export const ipdDetailsFixture = (uuid: string): IpdDetails => ({
  uuid,
  date: null,
  provider: null,
  notes: null,
});

/** An open IPD visit without admission or discharge details. */
export const visitSummaryFixture = (
  overrides: Partial<VisitSummary> = {},
): VisitSummary => ({
  uuid: 'visit-1',
  visitType: 'IPD',
  startDateTime: 1,
  stopDateTime: null,
  admissionDetails: null,
  dischargeDetails: null,
  ...overrides,
});
