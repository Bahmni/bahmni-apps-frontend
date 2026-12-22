import { formatCountry, formatGender } from '@bahmni/services';
import {
  formatSearchResult,
  needsDisplayKey,
  resultTransforms,
  validateConfigForActions,
} from '../utils';
import {
  mockActionsWithDuplicateKeys,
  mockContextWithMissingActionsArray,
  mockContextWithUnknownActionKey,
  mockContextWithValidActions,
} from './__mocks__/actionMocks';

describe('resultTransforms', () => {
  const identityT = (key: string) => key;

  it('registers all supported transform keys', () => {
    expect(Object.keys(resultTransforms).sort()).toEqual(
      [
        'formatAge',
        'formatCountry',
        'formatDate',
        'formatDateTime',
        'formatGender',
        'formatSearchResult',
        'formatTime',
      ].sort(),
    );
  });

  it.each([
    { key: 'formatGender', fn: formatGender },
    { key: 'formatCountry', fn: formatCountry },
  ])('wires $key into the map', ({ key, fn }) => {
    expect(resultTransforms[key]).toBe(fn);
  });

  it.each([
    { key: 'formatDate', value: '2024-03-28', contains: '2024' },
    { key: 'formatTime', value: '2024-03-28T14:30:00', contains: '2:30 PM' },
    { key: 'formatDateTime', value: '2024-03-28T14:30:00', contains: '2024' },
    { key: 'formatAge', value: '1990-01-01', contains: 'YEARS' },
  ])(
    '$key transform produces the expected output',
    ({ key, value, contains }) => {
      expect(resultTransforms[key](value, identityT)).toContain(contains);
    },
  );
});

describe('needsDisplayKey', () => {
  it.each(['formatDate', 'formatTime', 'formatDateTime', 'formatAge'])(
    'returns true for %s',
    (transform) => {
      expect(needsDisplayKey(transform)).toBe(true);
    },
  );

  it.each([
    undefined,
    'formatGender',
    'formatCountry',
    'formatSearchResult',
    'nonExistentTransform',
  ])('returns false for %s', (transform) => {
    expect(needsDisplayKey(transform)).toBe(false);
  });
});

describe('formatSearchResult', () => {
  const translations: Record<string, string> = {
    COMMON_SEARCH_RESULT_SCHEDULED: 'Scheduled',
    COMMON_SEARCH_RESULT_IN_PROGRESS: 'In Progress',
  };
  const t = (key: string) => translations[key] ?? key;

  it.each([
    {
      label: 'translates a simple value using its i18n key',
      value: 'Scheduled',
      expected: 'Scheduled',
    },
    {
      label: 'translates a camelCase value to its i18n key',
      value: 'inProgress',
      expected: 'In Progress',
    },
    {
      label: 'returns the i18n key when no translation is available',
      value: 'unknown',
      expected: 'COMMON_SEARCH_RESULT_UNKNOWN',
    },
    { label: 'returns null for empty string', value: '', expected: null },
    {
      label: 'returns null for whitespace-only string',
      value: '   ',
      expected: null,
    },
  ])('$label', ({ value, expected }) => {
    expect(formatSearchResult(value, t)).toBe(expected);
  });

  it('builds the translation key from the value', () => {
    const spy = jest.fn().mockReturnValue('Scheduled');
    formatSearchResult('Scheduled', spy);
    expect(spy).toHaveBeenCalledWith('COMMON_SEARCH_RESULT_SCHEDULED');
  });
});

describe('validateConfigForActions', () => {
  it('returns null when no actions are referenced', () => {
    const contexts = [
      {
        ...mockContextWithValidActions,
        resultFields: [{ translationKey: 'NAME', expression: 'name' }],
        actions: undefined,
      },
    ];
    expect(validateConfigForActions(contexts)).toBeNull();
  });

  it('returns null when actions are valid and properly referenced', () => {
    expect(validateConfigForActions([mockContextWithValidActions])).toBeNull();
  });

  it('returns error key when resultFields reference actions but no actions array is defined', () => {
    const result = validateConfigForActions([
      mockContextWithMissingActionsArray,
    ]);
    expect(result).toBe('COMMON_SEARCH_CONFIG_VALIDATION_UNKNOWN_ACTION');
  });

  it('returns error key when action key is duplicated', () => {
    const contexts = [
      {
        ...mockContextWithValidActions,
        actions: mockActionsWithDuplicateKeys,
      },
    ];
    const result = validateConfigForActions(contexts);
    expect(result).toBe('COMMON_SEARCH_CONFIG_VALIDATION_DUPLICATE_ACTION');
  });

  it('returns error key when resultField references unknown action key', () => {
    const result = validateConfigForActions([mockContextWithUnknownActionKey]);
    expect(result).toBe('COMMON_SEARCH_CONFIG_VALIDATION_UNKNOWN_ACTION');
  });
});
