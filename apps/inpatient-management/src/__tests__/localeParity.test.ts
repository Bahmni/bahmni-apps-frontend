import fs from 'fs';
import path from 'path';
import en from '../../public/locales/locale_en.json';
import es from '../../public/locales/locale_es.json';

const SRC_DIR = path.resolve(__dirname, '..');

const collectSourceFiles = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return entry.name === '__tests__' ? [] : collectSourceFiles(fullPath);
    }
    return /\.(ts|tsx)$/.test(entry.name) ? [fullPath] : [];
  });

// The shared user menu (header) translates with the host app's namespace, so this app must ship its keys,
// like admin, registration and appointments do. The app tests mock the widget, so check its source here.
const USER_MENU_DIR = path.resolve(
  SRC_DIR,
  '../../../packages/bahmni-widgets/src/userGlobalAction',
);

/** A key is present when it exists itself or both i18next plural variants (`_one`, `_other`) exist. */
const hasKey = (locale: string[], key: string): boolean =>
  locale.includes(key) ||
  (locale.includes(`${key}_one`) && locale.includes(`${key}_other`));

const usedKeys = (sourceFiles = collectSourceFiles(SRC_DIR)): string[] => {
  const keys = new Set<string>();
  sourceFiles.forEach((file) => {
    const source = fs.readFileSync(file, 'utf8');
    for (const match of source.matchAll(
      /(?:\bt\(\s*['"]|Key="|\blabel:\s*['"]|\bmessageKey:\s*['"])([A-Z0-9_]+)['"]/g,
    )) {
      keys.add(match[1]);
    }
    // Message keys of the data layer are plain literals that a component later passes to `t()`.
    for (const match of source.matchAll(
      /['"](INPATIENT_DATA_[A-Z0-9_]+)['"]/g,
    )) {
      keys.add(match[1]);
    }
  });
  return [...keys];
};

describe('locale files', () => {
  it('BM-SHELL-23 / BM-DATA-49: every translation key used in src, including the INPATIENT_DATA_ message keys of the data layer, exists in the en and es locale files', () => {
    const keys = usedKeys();
    expect(keys).toEqual(
      expect.arrayContaining([
        'INPATIENT_DATA_ERROR_FORBIDDEN',
        'INPATIENT_DATA_ERROR_LOCATION_MISSING',
      ]),
    );
    // Shared keys of the spec 002 error table that the data layer does not name itself.
    [...keys, 'INPATIENT_DATA_RETRY', 'INPATIENT_DATA_ERROR_TITLE'].forEach(
      (key) => {
        expect(hasKey(Object.keys(en), key)).toBe(true);
        expect(hasKey(Object.keys(es), key)).toBe(true);
      },
    );
  });

  it('BM-SHELL-23: every key the shared user menu uses exists in the en and es locale files (no raw keys in the header)', () => {
    const keys = usedKeys(collectSourceFiles(USER_MENU_DIR));
    expect(keys).toEqual(
      expect.arrayContaining([
        'USER_GLOBAL_ACTION_BUTTON',
        'USER_LOGOUT_GLOBAL_ACTION',
      ]),
    );
    keys.forEach((key) => {
      expect(Object.keys(en)).toContain(key);
      expect(Object.keys(es)).toContain(key);
    });
  });

  it('BM-SHELL-34: en and es have identical, sorted key sets and every Spanish text differs from the English one', () => {
    const enKeys = Object.keys(en);
    const esKeys = Object.keys(es);
    expect(esKeys).toEqual(enKeys);
    expect([...enKeys].sort()).toEqual(enKeys);
    [
      'CONFIG_ERROR_NOT_FOUND',
      'CONFIG_ERROR_VALIDATION_FAILED',
      'CONFIG_ERROR_SCHEMA_VALIDATION_FAILED',
    ].forEach((key) => expect(enKeys).toContain(key));
    enKeys.forEach((key) => {
      const spanish = (es as Record<string, string>)[key];
      expect(spanish.trim()).not.toBe('');
      expect(spanish).not.toBe((en as Record<string, string>)[key]);
    });
  });
});
