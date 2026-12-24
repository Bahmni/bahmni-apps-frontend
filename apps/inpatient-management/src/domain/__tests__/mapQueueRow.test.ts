import {
  filterQueueRows,
  mapQueueRow,
  type QueueRowView,
} from '../mapQueueRow';

const base = { uuid: 'p1', name: 'ZZ SpikeOne', identifier: 'ABC200002' };

describe('mapQueueRow', () => {
  it.each([
    ['given and family name', { givenName: 'A', familyName: 'B' }, 'A B'],
    ['given name only', { givenName: 'A', familyName: '' }, 'A'],
    [
      'given name with a null family name',
      { givenName: 'A', familyName: null },
      'A',
    ],
    [
      'a name that is set wins',
      { name: 'Full Name', givenName: 'A' },
      'Full Name',
    ],
  ])('BM-QUEUE-25: %s builds the name %s', (_title, columns, expected) => {
    expect(mapQueueRow({ uuid: 'p1', identifier: 'X', ...columns }).name).toBe(
      expected,
    );
  });

  it('BM-QUEUE-51: an empty name stays empty in the view, so the tile can show the identifier once', () => {
    expect(mapQueueRow({ ...base, name: '' }).name).toBe('');
  });

  it('BM-QUEUE-20: columns that are "", null or missing never produce the text null or undefined', () => {
    const view = mapQueueRow({
      uuid: '',
      name: null,
      identifier: undefined,
      activeVisitUuid: '',
      hasBeenAdmitted: '',
    });

    expect([view.name, view.identifier, view.display]).toEqual(['', '', ' - ']);
    expect(view.hasBeenAdmitted).toBe(false);
  });

  it('BM-QUEUE-52: a row without a hasBeenAdmitted column is not admitted and does not throw; true and "true" are admitted', () => {
    expect(mapQueueRow(base).hasBeenAdmitted).toBe(false);
    expect(
      mapQueueRow({ ...base, hasBeenAdmitted: true }).hasBeenAdmitted,
    ).toBe(true);
    expect(
      mapQueueRow({ ...base, hasBeenAdmitted: 'true' }).hasBeenAdmitted,
    ).toBe(true);
    expect(
      mapQueueRow({ ...base, hasBeenAdmitted: 'false' }).hasBeenAdmitted,
    ).toBe(false);
  });

  it.each([
    ['an existing extraIdentifier', { extraIdentifier: 'E1' }, 'E1'],
    [
      'the first value of a valid extraIdentifiers JSON',
      { extraIdentifiers: '{"National":"N-9","Other":"O-1"}' },
      'N-9',
    ],
    ['extraIdentifierVal', { extraIdentifierVal: 'V7' }, 'V7'],
    ['the identifier when nothing else exists', {}, 'ABC200002'],
  ])('BM-QUEUE-24: %s is the extra identifier', (_title, columns, expected) => {
    expect(mapQueueRow({ ...base, ...columns }).extraIdentifier).toBe(expected);
  });

  it.each([['{not json'], ['null'], ['"text"']])(
    'DEF-QUEUE-14, BM-QUEUE-26: extraIdentifiers %s falls back to the identifier without throwing',
    (extraIdentifiers) => {
      const view = mapQueueRow({ ...base, extraIdentifiers });

      expect(view.extraIdentifier).toBe('ABC200002');
      expect(view.identifier).toBe('ABC200002');
    },
  );

  it('BM-QUEUE-28: display joins the search columns with " - " (default identifier, name) and a missing column contributes nothing', () => {
    expect(mapQueueRow(base).display).toBe('ABC200002 - ZZ SpikeOne');
    expect(
      mapQueueRow({ ...base, ward: 'W1' }, { searchColumns: ['name', 'ward'] })
        .display,
    ).toBe('ZZ SpikeOne - W1');
    expect(
      mapQueueRow(base, { searchColumns: ['name', 'missing'] }).display,
    ).toBe('ZZ SpikeOne - ');
  });

  it('FR-QUEUE-013: an empty activeVisitUuid becomes null and a value is kept', () => {
    expect(
      mapQueueRow({ ...base, activeVisitUuid: '' }).activeVisitUuid,
    ).toBeNull();
    expect(mapQueueRow(base).activeVisitUuid).toBeNull();
    expect(
      mapQueueRow({ ...base, activeVisitUuid: 'V1' }).activeVisitUuid,
    ).toBe('V1');
  });
});

describe('filterQueueRows', () => {
  const rows: QueueRowView[] = [
    mapQueueRow({ uuid: '1', name: 'ZZ SpikeOne', identifier: 'ABC1' }),
    mapQueueRow({ uuid: '2', name: 'Other Person', identifier: 'XYZ2' }),
    mapQueueRow({ uuid: '3', name: 'ZZ SPIKETWO', identifier: 'ABC3' }),
  ];

  it('BM-QUEUE-28: the text matches the display case-insensitively and keeps the server order', () => {
    expect(filterQueueRows(rows, 'spike').map((row) => row.uuid)).toEqual([
      '1',
      '3',
    ]);
    expect(filterQueueRows(rows, 'abc1 - zz').map((row) => row.uuid)).toEqual([
      '1',
    ]);
    expect(filterQueueRows(rows, 'nobody')).toEqual([]);
  });

  it('BM-QUEUE-28: empty text returns every row', () => {
    expect(filterQueueRows(rows, '')).toEqual(rows);
  });
});
