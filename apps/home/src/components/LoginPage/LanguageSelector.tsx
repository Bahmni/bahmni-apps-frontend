import { Dropdown } from '@bahmni/design-system';
import {
  changeAppLanguage,
  findOfferedLocale,
  type LocaleInfo,
  useTranslation,
} from '@bahmni/services';
import { Language } from '@carbon/icons-react';
import React, { useState } from 'react';
import styles from './styles/LanguageSelector.module.scss';

export interface LanguageSelectorProps {
  /** The languages on offer; nothing is rendered without any. */
  locales?: LocaleInfo[];
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  locales = [],
}) => {
  const { t, i18n } = useTranslation();
  const [isSwitching, setIsSwitching] = useState(false);

  if (locales.length === 0) {
    return null;
  }

  const label = t('HOME_LOGIN_LANGUAGE_LABEL');

  const handleChange = async ({
    selectedItem,
  }: {
    selectedItem: LocaleInfo | null | undefined;
  }) => {
    if (isSwitching || !selectedItem || selectedItem.code === i18n.language) {
      return;
    }
    setIsSwitching(true);
    try {
      await changeAppLanguage(selectedItem.code);
    } catch {
      // the page stays in the language it was in
    } finally {
      setIsSwitching(false);
    }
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
