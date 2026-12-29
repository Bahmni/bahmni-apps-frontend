import Ajv2019 from 'ajv/dist/2019';
import schema from '../queueExtensionSchema.json';
import {
  QUEUE_CONFIG_INVALID,
  QUEUE_CONFIG_NOT_FOUND,
  validateQueueExtensions,
} from '../queueExtensionValidation';
import { SHIPPED_EXTENSION_MAP } from './shippedExtension';

// The schema cases below check the schema file itself; `validateQueueExtensions` compiles the same file.
const validate = new Ajv2019().compile(schema);

describe('validateQueueExtensions', () => {
  it('FR-QUEUE-001, FR-QUEUE-002: returns the valid map unchanged', () => {
    expect(validateQueueExtensions(SHIPPED_EXTENSION_MAP)).toBe(
      SHIPPED_EXTENSION_MAP,
    );
  });

  it('BM-QUEUE-07: an empty body and a map that fails the schema throw (config error state)', () => {
    expect(() => validateQueueExtensions(null)).toThrow(QUEUE_CONFIG_NOT_FOUND);
    expect(() =>
      validateQueueExtensions({ q: 'text' } as unknown as never),
    ).toThrow(QUEUE_CONFIG_INVALID);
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
