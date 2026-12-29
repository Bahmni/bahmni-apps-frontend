import type { BedResponse } from '@bahmni/services';
import type { EncounterConfig } from '../../types/encounterConfig';
import type { IpdDetails, VisitSummary } from '../../types/visit';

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

/** A patient on a bed as the tests describe it. */
export interface BedOccupant {
  uuid: string;
  identifier?: string;
  name?: string;
}

/** The API answer of `beds/{id}` for bed G4 (id 8, ward w1) of the admit tests, free unless occupants are given. */
export const admitBedResponse = ({
  bedId = 8,
  bedNumber = 'G4',
  patients = [],
}: {
  bedId?: number;
  bedNumber?: string;
  patients?: BedOccupant[];
} = {}): BedResponse => ({
  bedId,
  bedNumber,
  physicalLocation: { parentLocation: { uuid: 'w1' } },
  patients: patients.map(({ uuid, identifier, name }) => ({
    uuid,
    display: identifier && name ? `${identifier} - ${name}` : name,
    identifiers: identifier ? [{ identifier }] : [],
  })),
});
