import { getConfig } from '@bahmni/services';
import Ajv2019 from 'ajv/dist/2019';
import { getQueueExtensions } from '../queueConfig';
import schema from '../schema.json';
import { SHIPPED_EXTENSION_MAP } from './shippedExtension';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getConfig: jest.fn(),
}));

const mockGetConfig = getConfig as jest.Mock;

// Mirrors how getConfig() in @bahmni/services validates the file at load time.
const validate = new Ajv2019().compile(schema);

afterEach(() => mockGetConfig.mockReset());

describe('getQueueExtensions', () => {
  it('FR-QUEUE-001, FR-QUEUE-002: reads ipd/extension.json (never adt) with the queue schema and returns the map unchanged', async () => {
    mockGetConfig.mockResolvedValue(SHIPPED_EXTENSION_MAP);

    await expect(getQueueExtensions()).resolves.toBe(SHIPPED_EXTENSION_MAP);

    const [url, usedSchema] = mockGetConfig.mock.calls[0];
    expect(url).toBe('/bahmni_config/openmrs/apps/ipd/extension.json');
    expect(url).not.toContain('apps/adt');
    expect(usedSchema).toBe(schema);
  });
});

describe('queue extension schema', () => {
  it('FR-QUEUE-001: the shipped five-entry object map is valid, including unknown keys of an entry and of extensionParams', () => {
    expect(validate(SHIPPED_EXTENSION_MAP)).toBe(true);
    expect(
      validate({
        q: {
          id: 'q',
          showPrint: true,
          links: [],
          extensionParams: {
            view: 'tabular',
            refreshTime: 30,
            targetedTab: 'x',
          },
        },
      }),
    ).toBe(true);
  });

  it('BM-QUEUE-07: a valid file without queue entries is valid (the none-available state, not the config error)', () => {
    expect(validate({})).toBe(true);
    expect(validate({ other: { extensionPointId: 'org.bahmni.other' } })).toBe(
      true,
    );
  });

  it.each([
    ['a non-object root', 'not an object'],
    ['an array root', []],
    ['an entry that is not an object', { q: 'text' }],
    ['a wrongly typed order', { q: { id: 'q', order: '1' } }],
    ['a non-string requiredPrivilege', { q: { requiredPrivilege: ['a'] } }],
    [
      'non-string searchColumns',
      { q: { extensionParams: { searchColumns: [1] } } },
    ],
  ])(
    'BM-QUEUE-07: %s fails validation (config error state)',
    (_title, data) => {
      expect(validate(data)).toBe(false);
    },
  );
});
