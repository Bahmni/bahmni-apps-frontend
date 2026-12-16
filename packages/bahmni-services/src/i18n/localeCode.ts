// OpenMRS writes regional locales as pt-BR, while translation files and
// locale_languages.json use pt_BR.
export const toLocaleCode = (code: string): string =>
  code.trim().replace(/-/g, '_');

// A code ends up in translation file URLs and localStorage, so anything that
// is not shaped like a locale (en, pt_BR, zh_Hans_CN) is dropped.
const LOCALE_CODE_PATTERN = /^[A-Za-z]{2,3}(_[A-Za-z0-9]{2,8})*$/;
export const isLocaleCode = (code: string): boolean =>
  LOCALE_CODE_PATTERN.test(code);
