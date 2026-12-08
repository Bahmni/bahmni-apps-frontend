import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';
import { LOCALE_STORAGE_KEY } from './constants';
import { getTranslations, getUserPreferredLocale } from './translationService';

/**
 * Initialize i18n with pre-loaded translations for a specific namespace
 * This function should be called before rendering the app
 *
 * @param namespace - The namespace for translations (e.g., 'clinical', 'registration')
 * @returns Initialized i18n instance
 */
export const initI18n = async (namespace: string) => {
  const userPreferredLocale = getUserPreferredLocale();
  const translations = await getTranslations(userPreferredLocale, namespace);

  if (i18n.isInitialized) {
    // Add namespace without reinitializing to preserve existing namespaces
    Object.entries(translations).forEach(([lang, namespaces]) => {
      Object.entries(namespaces).forEach(([ns, resources]) => {
        i18n.addResourceBundle(lang, ns, resources, true, true);
      });
    });

    i18n.options.defaultNS = namespace;
    i18n.options.fallbackNS = Object.keys(i18n.store.data[i18n.language] ?? {});
  } else {
    // First initialization
    await i18n
      .use(LanguageDetector)
      .use(initReactI18next)
      .init({
        fallbackLng: 'en',
        ns: [namespace],
        defaultNS: namespace,
        resources: translations,
        detection: {
          order: ['localStorage'],
          lookupLocalStorage: LOCALE_STORAGE_KEY,
        },
        interpolation: {
          escapeValue: false,
        },
        react: {
          useSuspense: true,
        },
      });
  }

  return i18n;
};

export default initI18n;

/**
 * Switches the app language. Only the active language's translations are
 * loaded at start-up, so the new language's bundles are fetched for every
 * namespace already in the store first. A bundle that fails to load comes back
 * empty and does not stop the switch. i18next's language detector stores the
 * choice under NG_TRANSLATE_LANG_KEY, which the Angular and React apps read.
 */
export const changeAppLanguage = async (code: string): Promise<void> => {
  const namespaces = new Set<string>();
  Object.values(i18n.store?.data ?? {}).forEach((languageNamespaces) =>
    Object.keys(languageNamespaces ?? {}).forEach((ns) => namespaces.add(ns)),
  );

  const bundles = await Promise.all(
    [...namespaces].map((ns) => getTranslations(code, ns)),
  );
  bundles.forEach((translations) =>
    Object.entries(translations).forEach(([lang, byNamespace]) =>
      Object.entries(byNamespace).forEach(([ns, resources]) =>
        i18n.addResourceBundle(lang, ns, resources, true, true),
      ),
    ),
  );

  await i18n.changeLanguage(code);
};
