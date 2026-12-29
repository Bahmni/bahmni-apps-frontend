import { toQueueRows, toQueueSqlParams } from '../queueMapper';

describe('toQueueSqlParams', () => {
  it('FR-DATA-024: sends the login location and adds the provider and the extra params only when given', () => {
    expect(
      toQueueSqlParams({ id: 'toAdmit' }, { loginLocationUuid: 'L1' }),
    ).toEqual({ location_uuid: 'L1' });
    expect(
      toQueueSqlParams(
        { id: 'adt', additionalParams: '{"a":1}' },
        { loginLocationUuid: 'L1', providerUuid: 'pr1' },
      ),
    ).toEqual({
      location_uuid: 'L1',
      provider_uuid: 'pr1',
      additionalParams: '{"a":1}',
    });
  });
});

describe('toQueueRows', () => {
  it('BM-DATA-40: hasBeenAdmitted is a boolean whatever the SQL returns, and a missing column means not admitted', () => {
    const row = (extra: Record<string, unknown>) => ({
      uuid: 'p',
      name: 'Jane',
      identifier: 'IQ1',
      ...extra,
    });

    const rows = toQueueRows([
      row({ hasBeenAdmitted: 'true', activeVisitUuid: 'v1' }),
      row({ hasBeenAdmitted: true }),
      row({ hasBeenAdmitted: 'false' }),
      row({}),
    ]);

    expect(rows.map((r) => r.hasBeenAdmitted)).toEqual([
      true,
      true,
      false,
      false,
    ]);
    expect(rows[0].activeVisitUuid).toBe('v1');
    expect(rows[3].activeVisitUuid).toBeNull();
  });
});
