// OpenMRS writes regional locales as pt-BR, while translation files and
// locale_languages.json use pt_BR.
export const toLocaleCode = (code: string): string =>
  code.trim().replace(/-/g, '_');
