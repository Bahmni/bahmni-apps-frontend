import { resolveAdmitVisitTypeUuid } from '../admitRequest';
import { encounterConfigFixture, visitSummaryFixture } from './admitFixtures';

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

  it.each(['__proto__', 'constructor', 'toString'])(
    'BM-ADMIT-22, R-53: the default visit type name "%s" is invalid, never a uuid',
    (name) => {
      expect(resolve('convert', null, name)).toEqual({
        ok: false,
        code: 'DEFAULT_VISIT_TYPE_INVALID',
      });
    },
  );
});
