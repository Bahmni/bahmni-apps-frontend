import { Dropdown } from '@bahmni/design-system';
import {
  changeAppLanguage,
  findOfferedLocale,
  type LocaleInfo,
  useTranslation,
} from '@bahmni/services';
import { Language } from '@carbon/icons-react';
import { useMutation } from '@tanstack/react-query';
import React from 'react';
import styles from './styles/LanguageSelector.module.scss';

export interface LanguageSelectorProps {
  /** The languages on offer; nothing is rendered without any. */
  locales?: LocaleInfo[];
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  locales = [],
}) => {
  const { t, i18n } = useTranslation();
  const { mutate: switchLanguage, isPending: isSwitching } = useMutation({
    mutationFn: changeAppLanguage,
    // The page stays in the language it was in.
    onError: (error) => {
      // eslint-disable-next-line no-console
      console.warn('Failed to switch the language:', error);
    },
  });

  if (locales.length === 0) {
    return null;
  }

  const label = t('HOME_LOGIN_LANGUAGE_LABEL');

  const handleChange = ({
    selectedItem,
  }: {
    selectedItem: LocaleInfo | null | undefined;
  }) => {
    if (isSwitching || !selectedItem || selectedItem.code === i18n.language) {
      return;
    }
    switchLanguage(selectedItem.code);
  };

  return (
    <div
      className={styles.selector}
      aria-busy={isSwitching}
      data-testid="login-language-selector"
    >
      <Dropdown<LocaleInfo>
        id="login-language"
        type="inline"
        size="sm"
        className={styles.container}
        titleText={
          <span className={styles.title}>
            <Language size={16} className={styles.icon} />
            <span className={styles.titleText}>{label}</span>
          </span>
        }
        // Shown only when the active language is not one of the offered ones.
        label={label}
        items={locales}
        itemToString={(item) => item?.nativeName ?? ''}
        selectedItem={findOfferedLocale(locales, i18n.language)}
        onChange={handleChange}
        testId="login-language-dropdown"
      />
    </div>
  );
};
