import type { EncounterConfig } from '../../types/encounterConfig';
import {
  buildTransferRequest,
  resolveTransferEncounterType,
  resolveTransferVisitTypeUuid,
} from '../transferRequest';

const config: EncounterConfig = {
  visitTypes: { IPD: 'ipd-uuid', OPD: 'opd-uuid' },
  encounterTypes: { ADMISSION: 'adm-uuid', TRANSFER: 'transfer-uuid' },
};

const noteConcept = { uuid: 'c1', name: 'Adt Notes', dataType: 'Text' };

describe('transferRequest', () => {
  it('BM-XFER-13: a configuration without TRANSFER stops the chain with ENCOUNTER_TYPE_MISSING', () => {
    expect(
      resolveTransferEncounterType({ ...config, encounterTypes: {} }),
    ).toEqual({ ok: false, code: 'ENCOUNTER_TYPE_MISSING' });
    expect(resolveTransferEncounterType(config)).toEqual({
      ok: true,
      uuid: 'transfer-uuid',
    });
  });

  it('BM-XFER-14, BM-XFER-20, DEF-XFER-05, DEF-XFER-13: the visit type is the open visit own type; an unknown name refuses and is never null', () => {
    expect(resolveTransferVisitTypeUuid(config, 'OPD')).toEqual({
      ok: true,
      uuid: 'opd-uuid',
    });
    expect(resolveTransferVisitTypeUuid(config, 'DAYCARE')).toEqual({
      ok: false,
      code: 'VISIT_TYPE_UNKNOWN',
    });
  });

  it('BM-XFER-06: a trimmed note becomes exactly one observation; whitespace-only becomes an empty list', () => {
    const withNote = buildTransferRequest({
      patientUuid: 'p1',
      encounterTypeUuid: 'transfer-uuid',
      visitTypeUuid: 'opd-uuid',
      noteConcept,
      noteText: '  Moved for isolation  ',
      locationUuid: 'loc-1',
      practitionerUuid: 'pr-1',
    });

    expect(withNote.observations).toEqual([
      { concept: noteConcept, value: 'Moved for isolation', groupMembers: [] },
    ]);
    const withoutNote = buildTransferRequest({
      patientUuid: 'p1',
      encounterTypeUuid: 'transfer-uuid',
      visitTypeUuid: 'opd-uuid',
      noteConcept,
      noteText: '   ',
      locationUuid: 'loc-1',
      practitionerUuid: 'pr-1',
    });
    expect(withoutNote.observations).toEqual([]);
  });

  it('BM-XFER-25: a missing practitioner uuid throws and providers is never empty; the body has exactly the six legacy keys', () => {
    expect(() =>
      buildTransferRequest({
        patientUuid: 'p1',
        encounterTypeUuid: 'transfer-uuid',
        visitTypeUuid: 'opd-uuid',
        noteConcept: null,
        noteText: '',
        locationUuid: 'loc-1',
        practitionerUuid: '',
      }),
    ).toThrow();

    const body = buildTransferRequest({
      patientUuid: 'p1',
      encounterTypeUuid: 'transfer-uuid',
      visitTypeUuid: 'opd-uuid',
      noteConcept: null,
      noteText: '',
      locationUuid: 'loc-1',
      practitionerUuid: 'pr-1',
    });
    expect(body).toEqual({
      patientUuid: 'p1',
      encounterTypeUuid: 'transfer-uuid',
      visitTypeUuid: 'opd-uuid',
      observations: [],
      locationUuid: 'loc-1',
      providers: [{ uuid: 'pr-1' }],
    });
  });
});
