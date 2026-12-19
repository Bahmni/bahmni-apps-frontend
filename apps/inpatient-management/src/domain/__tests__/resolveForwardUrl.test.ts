import { LEGACY_PATIENT_FORWARD_URL } from '../../constants/queue';
import { buildBedsPath } from '../../constants/routes';
import { resolveForwardUrl } from '../resolveForwardUrl';

const ORIGIN = 'https://h';
const row = { uuid: 'p1', activeVisitUuid: 'V1' as string | null };

describe('resolveForwardUrl', () => {
  it.each([
    ['an absent forwardUrl', undefined],
    ['an empty forwardUrl', ''],
    ['the shipped legacy forwardUrl', LEGACY_PATIENT_FORWARD_URL],
  ])('BM-QUEUE-32: %s opens the patient route of this app', (_title, url) => {
    expect(resolveForwardUrl(url, row, ORIGIN)).toEqual({
      kind: 'internal',
      path: buildBedsPath({ patientUuid: 'p1' }),
    });
  });

  it('BM-QUEUE-32: the shipped legacy forwardUrl opens the patient even for a row without an active visit', () => {
    expect(
      resolveForwardUrl(
        LEGACY_PATIENT_FORWARD_URL,
        { uuid: 'p1', activeVisitUuid: null },
        ORIGIN,
      ),
    ).toEqual({ kind: 'internal', path: '/ward-management/beds/patient/p1' });
  });

  it('BM-QUEUE-33: tokens are substituted and encoded and the target is a same-origin url', () => {
    expect(
      resolveForwardUrl(
        '/other/{{patientUuid}}/{{visitUuid}}',
        { uuid: 'p1', activeVisitUuid: 'V 1' },
        ORIGIN,
      ),
    ).toEqual({ kind: 'url', href: 'https://h/other/p1/V%201' });
  });

  it('BM-QUEUE-33: the encounterUuid token is the literal "active"', () => {
    expect(resolveForwardUrl('/e/{{encounterUuid}}', row, ORIGIN)).toEqual({
      kind: 'url',
      href: 'https://h/e/active',
    });
  });

  it.each([
    ['an empty activeVisitUuid', '/other/{{patientUuid}}/{{visitUuid}}', ''],
    ['a null activeVisitUuid', '/other/{{visitUuid}}', null],
  ])('BM-QUEUE-33: %s is refused as no-active-visit', (_title, url, visit) => {
    expect(
      resolveForwardUrl(url, { uuid: 'p1', activeVisitUuid: visit }, ORIGIN),
    ).toEqual({ kind: 'refused', reason: 'no-active-visit' });
  });

  it('DEF-QUEUE-08, BM-QUEUE-33: a url with an unresolved token is refused, never opened with the text null in it', () => {
    expect(resolveForwardUrl('/other/{{foo}}', row, ORIGIN)).toEqual({
      kind: 'refused',
      reason: 'unresolved-token',
    });
  });

  it.each([
    ['https://other.example/x/{{patientUuid}}'],
    ['javascript:alert({{patientUuid}})'],
  ])('BM-QUEUE-34: %s is refused as cross-origin', (url) => {
    expect(resolveForwardUrl(url, row, ORIGIN)).toEqual({
      kind: 'refused',
      reason: 'cross-origin',
    });
  });

  it('BM-QUEUE-35: an empty patient uuid is refused before any other rule, even with an unusable url', () => {
    expect(
      resolveForwardUrl(
        '/other/{{foo}}',
        { uuid: '', activeVisitUuid: 'V1' },
        ORIGIN,
      ),
    ).toEqual({ kind: 'refused', reason: 'missing-uuid' });
    expect(
      resolveForwardUrl(undefined, { uuid: '', activeVisitUuid: null }, ORIGIN),
    ).toEqual({ kind: 'refused', reason: 'missing-uuid' });
  });
});
