import type { UserPrivilege } from '@bahmni/services';
import type { QueueDefinition } from '../../services/queue';
import type { QueueExtensionMap } from '../../services/queueConfig';
import {
  getVisibleQueues,
  parseQueueEntries,
  resolveQueueLabel,
  resolveSelectedQueueId,
} from '../queueDefinitions';

const privilege = (name: string): UserPrivilege => ({ uuid: name, name });

const queue = (
  id: string,
  extra: Partial<QueueDefinition> = {},
): QueueDefinition => ({ id, ...extra });

describe('parseQueueEntries', () => {
  it('DEF-QUEUE-09, DEF-QUEUE-20, BM-QUEUE-10: the legacy object map (singular requiredPrivilege, view, refreshTime, ignored keys) parses, keeps only queue entries of type config in file order and skips an entry without id', () => {
    const map: QueueExtensionMap = {
      first: {
        id: 'q.first',
        extensionPointId: 'org.bahmni.patient.search',
        type: 'config',
        label: 'First',
        order: 2,
        requiredPrivilege: 'app:adt',
        extensionParams: {
          searchHandler: 'emrapi.sqlSearch.first',
          translationKey: 'FIRST_KEY',
          forwardUrl: '#/bedManagement/patient/{{patientUuid}}',
          additionalParams: '{"a":1}',
          searchColumns: ['name', 'identifier'],
          view: 'tabular',
          refreshTime: 30,
          showPrint: true,
          targetedTab: 'x',
          links: [],
        },
      },
      otherPoint: {
        id: 'q.other',
        extensionPointId: 'org.bahmni.home.dashboard',
        type: 'config',
      },
      otherType: {
        id: 'q.link',
        extensionPointId: 'org.bahmni.patient.search',
        type: 'link',
      },
      noId: {
        extensionPointId: 'org.bahmni.patient.search',
        type: 'config',
      },
      second: {
        id: 'q.second',
        extensionPointId: 'org.bahmni.patient.search',
        type: 'config',
      },
    };

    expect(parseQueueEntries(map)).toEqual([
      {
        id: 'q.first',
        label: 'First',
        order: 2,
        requiredPrivilege: 'app:adt',
        searchHandler: 'emrapi.sqlSearch.first',
        translationKey: 'FIRST_KEY',
        forwardUrl: '#/bedManagement/patient/{{patientUuid}}',
        additionalParams: '{"a":1}',
        searchColumns: ['name', 'identifier'],
      },
      { id: 'q.second' },
    ]);
  });
});

describe('getVisibleQueues', () => {
  it('BM-QUEUE-03: an entry with a requiredPrivilege is absent without it and present with it (case-sensitive)', () => {
    const definitions = [
      queue('guarded', { requiredPrivilege: 'app:xyz' }),
      queue('open'),
    ];

    expect(
      getVisibleQueues(definitions, [privilege('app:adt')]).map((q) => q.id),
    ).toEqual(['open']);
    expect(
      getVisibleQueues(definitions, [privilege('APP:XYZ')]).map((q) => q.id),
    ).toEqual(['open']);
    expect(
      getVisibleQueues(definitions, [privilege('app:xyz')]).map((q) => q.id),
    ).toEqual(['guarded', 'open']);
  });

  it('FR-QUEUE-003: an entry without requiredPrivilege is kept for everyone, even with an empty or unloaded privilege list', () => {
    const definitions = [
      queue('open'),
      queue('blank', { requiredPrivilege: '' }),
      queue('guarded', { requiredPrivilege: 'app:adt' }),
    ];

    expect(getVisibleQueues(definitions, []).map((q) => q.id)).toEqual([
      'open',
      'blank',
    ]);
    expect(getVisibleQueues(definitions, null).map((q) => q.id)).toEqual([
      'open',
      'blank',
    ]);
  });

  it.each([
    ['order 5,1,3 sorts ascending', [5, 1, 3], ['b', 'c', 'a']],
    ['equal order keeps file order', [2, 2, 2], ['a', 'b', 'c']],
    [
      'a missing order keeps file order',
      [undefined, undefined, undefined],
      ['a', 'b', 'c'],
    ],
    [
      'entries without an order follow the ordered ones, each group in file order',
      [undefined, 2, undefined],
      ['b', 'a', 'c'],
    ],
  ])('BM-QUEUE-04: %s', (_name, orders, expected) => {
    const definitions = ['a', 'b', 'c'].map((id, index) =>
      queue(id, { order: orders[index] }),
    );

    expect(getVisibleQueues(definitions, []).map((q) => q.id)).toEqual(
      expected,
    );
  });
});

describe('resolveQueueLabel', () => {
  const echo = (key: string) => key;
  const translate = (key: string) => (key === 'KNOWN_KEY' ? 'Translated' : key);

  it('BM-QUEUE-05: the translation is used when it resolves', () => {
    expect(
      resolveQueueLabel(
        queue('q', { translationKey: 'KNOWN_KEY', label: 'Label' }),
        translate,
      ),
    ).toBe('Translated');
  });

  it('BM-QUEUE-05: the label is used when translate echoes the key or there is no translationKey, the id when both are absent', () => {
    expect(
      resolveQueueLabel(
        queue('q', { translationKey: 'MISSING_KEY', label: 'Label' }),
        echo,
      ),
    ).toBe('Label');
    expect(resolveQueueLabel(queue('q', { label: 'Label' }), echo)).toBe(
      'Label',
    );
    expect(resolveQueueLabel(queue('q.id'), echo)).toBe('q.id');
    expect(
      resolveQueueLabel(queue('q.id', { translationKey: 'MISSING_KEY' }), echo),
    ).toBe('q.id');
  });
});

describe('resolveSelectedQueueId', () => {
  const visible = [queue('a'), queue('b'), queue('c')];

  it.each([
    ['BM-QUEUE-08: a visible url value is kept', 'b', null, 'b'],
    ['BM-QUEUE-08: an unknown url value gives the first', 'zzz', null, 'a'],
    [
      'BM-QUEUE-08: an unknown url value ignores the remembered id',
      'zzz',
      'c',
      'a',
    ],
    ['BM-QUEUE-09: no url value uses the remembered id', null, 'c', 'c'],
    ['BM-QUEUE-09: an empty url value uses the remembered id', '', 'c', 'c'],
    [
      'BM-QUEUE-09: a remembered id that is not visible gives the first',
      null,
      'gone',
      'a',
    ],
    ['BM-QUEUE-09: the url value wins over the remembered id', 'b', 'c', 'b'],
    ['BM-QUEUE-01: nothing given gives the first', null, null, 'a'],
  ])('%s', (_name, urlValue, remembered, expected) => {
    expect(resolveSelectedQueueId({ visible, urlValue, remembered })).toBe(
      expected,
    );
  });
});
