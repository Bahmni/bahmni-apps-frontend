import { Link } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import React from 'react';
import styles from './styles/LoginPage.module.scss';

export interface LoginHelpProps {
  /** The Help Guide link. */
  helpLinkUrl?: string;
  /** Where to reach an administrator. */
  adminLinkUrl?: string;
}

const PLACEHOLDER = /(\{\{\w+\}\})/;

export const LoginHelp: React.FC<LoginHelpProps> = ({
  helpLinkUrl,
  adminLinkUrl,
}) => {
  const { t } = useTranslation();

  // Only what is configured is offered, and the sentence adapts to it.
  if (!helpLinkUrl && !adminLinkUrl) {
    return null;
  }

  let sentenceKey = 'HOME_LOGIN_HELP_ADMIN';
  if (helpLinkUrl && adminLinkUrl) {
    sentenceKey = 'HOME_LOGIN_HELP_BOTH';
  } else if (helpLinkUrl) {
    sentenceKey = 'HOME_LOGIN_HELP_GUIDE';
  }

  const renderLink = (href: string, labelKey: string, testId: string) => (
    <Link href={href} target="_blank" rel="noopener noreferrer" testId={testId}>
      {t(labelKey)}
    </Link>
  );
  const links: Record<string, React.ReactNode> = {
    helpGuide:
      helpLinkUrl &&
      renderLink(
        helpLinkUrl,
        'HOME_LOGIN_HELP_GUIDE_LINK',
        'login-help-guide-link',
      ),
    admin:
      adminLinkUrl &&
      renderLink(
        adminLinkUrl,
        'HOME_LOGIN_HELP_ADMIN_LINK',
        'login-help-admin-link',
      ),
  };

  // The sentence is one translation so each language can order its words as it
  // needs; the {{placeholders}} mark where the links go. skipOnVariables keeps
  // them in the text instead of blanking them, since they are not i18next
  // values.
  const sentence = t(sentenceKey, { interpolation: { skipOnVariables: true } });

  // Each piece keyed by where it starts in the sentence, which is stable.
  let offset = 0;
  const content = sentence.split(PLACEHOLDER).map((part) => {
    const key = offset;
    offset += part.length;
    const name = /^\{\{(\w+)\}\}$/.exec(part)?.[1];
    return (
      <React.Fragment key={key}>{name ? links[name] : part}</React.Fragment>
    );
  });

  return (
    <p className={styles.help} data-testid="login-help">
      {content}
    </p>
  );
};
