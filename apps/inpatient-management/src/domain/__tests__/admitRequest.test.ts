import {
  buildAdmitRequest,
  checkAdmitConfig,
  resolveAdmitEncounterType,
  resolveAdmitVisitTypeUuid,
} from '../admitRequest';
import { encounterConfigFixture, visitSummaryFixture } from './admitFixtures';

const concept = { uuid: 'c1', name: 'Adt Notes', dataType: 'Text' };
const base = {
  patientUuid: 'p1',
  encounterTypeUuid: 'admission-uuid',
  visitTypeUuid: 'ipd-uuid',
  noteConcept: concept,
  noteText: '',
  locationUuid: 'loc-1',
  practitionerUuid: 'pr-1',
};

describe('checkAdmitConfig', () => {
  it('DEF-ADMIT-12, BM-ADMIT-22: an absent default visit type is NOT_FOUND, one that is not a server visit type is INVALID, a valid one passes', () => {
    const config = encounterConfigFixture();
    expect(checkAdmitConfig({ config, defaultVisitName: null })).toBe(
      'DEFAULT_VISIT_TYPE_NOT_FOUND',
    );
    expect(checkAdmitConfig({ config, defaultVisitName: 'Foo' })).toBe(
      'DEFAULT_VISIT_TYPE_INVALID',
    );
    expect(checkAdmitConfig({ config, defaultVisitName: 'IPD' })).toBeNull();
  });
});

describe('resolveAdmitEncounterType', () => {
  it('BM-ADMIT-23: a server configuration without ADMISSION stops with ENCOUNTER_TYPE_MISSING', () => {
    expect(resolveAdmitEncounterType(encounterConfigFixture())).toEqual({
      ok: true,
      uuid: 'admission-uuid',
    });
    expect(
      resolveAdmitEncounterType(encounterConfigFixture({ encounterTypes: {} })),
    ).toEqual({ ok: false, code: 'ENCOUNTER_TYPE_MISSING' });
  });
});

describe('resolveAdmitVisitTypeUuid', () => {
  const config = encounterConfigFixture();
  const resolve = (
    branch: 'plain' | 'convert',
    visitSummary: ReturnType<typeof visitSummaryFixture> | null,
    defaultVisitName: string | null = 'IPD',
  ) =>
    resolveAdmitVisitTypeUuid({
      branch,
      visitSummary,
      config,
      defaultVisitName,
    });

  it('DEF-ADMIT-05, DEF-ADMIT-26, BM-ADMIT-15: a plain admit into an open OPD visit carries the OPD type uuid, never the default one (legacy sent IPD)', () => {
    expect(resolve('plain', visitSummaryFixture({ visitType: 'OPD' }))).toEqual(
      { ok: true, uuid: 'opd-uuid' },
    );
  });

  it('BM-ADMIT-11, BM-ADMIT-15: a plain admit with no open visit (none, or already ended) and every convert carry the default type uuid', () => {
    expect(resolve('plain', null)).toEqual({ ok: true, uuid: 'ipd-uuid' });
    expect(
      resolve(
        'plain',
        visitSummaryFixture({ visitType: 'OPD', stopDateTime: 5 }),
      ),
    ).toEqual({ ok: true, uuid: 'ipd-uuid' });
    expect(
      resolve('convert', visitSummaryFixture({ visitType: 'OPD' })),
    ).toEqual({ ok: true, uuid: 'ipd-uuid' });
  });

  it('BM-ADMIT-15: an open visit whose type name the server does not know stops with VISIT_TYPE_UNKNOWN instead of sending null', () => {
    expect(
      resolve('plain', visitSummaryFixture({ visitType: 'Mystery' })),
    ).toEqual({ ok: false, code: 'VISIT_TYPE_UNKNOWN' });
  });

  it('BM-ADMIT-22: a missing or invalid default visit type fails on every branch, even when the open visit type would resolve', () => {
    expect(
      resolve('plain', visitSummaryFixture({ visitType: 'OPD' }), null),
    ).toEqual({ ok: false, code: 'DEFAULT_VISIT_TYPE_NOT_FOUND' });
    expect(resolve('convert', null, 'Foo')).toEqual({
      ok: false,
      code: 'DEFAULT_VISIT_TYPE_INVALID',
    });
  });
});

describe('buildAdmitRequest', () => {
  it('DEF-ADMIT-13, BM-ADMIT-10: a note becomes one trimmed observation of the notes concept; spaces only, no text or no concept give none', () => {
    expect(
      buildAdmitRequest({ ...base, noteText: '  Needs isolation ' })
        .observations,
    ).toEqual([
      { concept: concept, value: 'Needs isolation', groupMembers: [] },
    ]);
    expect(
      buildAdmitRequest({ ...base, noteText: '   ' }).observations,
    ).toEqual([]);
    expect(
      buildAdmitRequest({ ...base, noteText: 'x', noteConcept: null })
        .observations,
    ).toEqual([]);
  });
});
