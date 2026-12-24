/**
 * Registry of TanStack Query keys of the app (spec 001 seeded it, spec 002 FR-DATA-029 extends it).
 * Keys hold only uuids, numeric ids, room names, concept names and queue ids, never PII (R-21).
 */
type QueryKey = Array<string | number>;

const ROOT = 'inpatient';

export const inpatientKeys = {
  config: [ROOT, 'config'] as string[],
  wards: (): QueryKey => [ROOT, 'wards'],
  ward: (wardUuid: string): QueryKey => [ROOT, 'ward', wardUuid],
  bed: (bedId: number): QueryKey => [ROOT, 'bed', bedId],
  patientBed: (patientUuid: string, visitUuid?: string): QueryKey =>
    visitUuid
      ? [ROOT, 'patientBed', patientUuid, visitUuid]
      : [ROOT, 'patientBed', patientUuid],
  roomList: (roomName: string): QueryKey => [ROOT, 'roomList', roomName],
  bedTags: (): QueryKey => [ROOT, 'bedTags'],
  visit: (patientUuid: string): QueryKey => [ROOT, 'visit', patientUuid],
  visitLocation: (loginLocationUuid: string): QueryKey => [
    ROOT,
    'visitLocation',
    loginLocationUuid,
  ],
  encounterConfig: (): QueryKey => [ROOT, 'encounterConfig'],
  patient: (patientUuid: string): QueryKey => [ROOT, 'patient', patientUuid],
  queue: (definitionId: string): QueryKey => [ROOT, 'queue', definitionId],
  // Deliberately outside the `queue` prefix: bed assignment must not refetch the queue definitions.
  queueConfig: (): QueryKey => [ROOT, 'queueConfig'],
  // The primary identifier type name of the "All" search placeholder (spec 005).
  identifierTypes: (): QueryKey => [ROOT, 'identifierTypes'],
  adtNotesConcept: (conceptName: string): QueryKey => [
    ROOT,
    'adtNotesConcept',
    conceptName,
  ],
  visits: (patientUuid: string): QueryKey => [ROOT, 'visits', patientUuid],
  // A failure a hook derives before any request (invalid bed id, missing login location) is cached under its own key.
  invalid: (scope: string): QueryKey => [ROOT, 'invalid', scope],
};

export interface AdtInvalidationContext {
  patientUuid: string;
  /** Wards touched by the action (old and new on a transfer); `null` when a ward is unknown. */
  wardUuids: Array<string | null>;
  bedIds: number[];
  /** Rooms touched; the whole room-list prefix is invalidated when absent. */
  roomNames?: string[];
}

/**
 * Keys invalidated after EVERY successful bed assignment or release (FR-DATA-038).
 * Never the tag master data or the queue definitions.
 */
export const getAdtInvalidationKeys = ({
  patientUuid,
  wardUuids,
  bedIds,
  roomNames,
}: AdtInvalidationContext): QueryKey[] => {
  const knownWards = wardUuids.filter(
    (wardUuid): wardUuid is string => wardUuid !== null,
  );
  const hasUnknownWard = knownWards.length !== wardUuids.length;

  return [
    [ROOT, 'queue'],
    inpatientKeys.wards(),
    ...(hasUnknownWard ? [[ROOT, 'ward']] : []),
    ...knownWards.map(inpatientKeys.ward),
    ...(roomNames
      ? roomNames.map(inpatientKeys.roomList)
      : [[ROOT, 'roomList']]),
    inpatientKeys.patientBed(patientUuid),
    ...bedIds.map(inpatientKeys.bed),
    inpatientKeys.visit(patientUuid),
    inpatientKeys.visits(patientUuid),
  ];
};

/** Keys invalidated after a bed tag assignment or removal: counts, wards and tag master data are unchanged. */
export const getTagEditInvalidationKeys = (wardUuid: string): QueryKey[] => [
  inpatientKeys.ward(wardUuid),
  [ROOT, 'roomList'],
];
