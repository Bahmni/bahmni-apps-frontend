import { Loading } from '@bahmni/design-system';
import { hasPrivilege, useTranslation } from '@bahmni/services';
import { useNotification, useUserPrivilege } from '@bahmni/widgets';
import React, { ReactNode, useEffect } from 'react';
import { APP_ADT_PRIVILEGE } from '../../constants/app';
import { GuardPanel } from '../GuardPanel';

interface PrivilegeGuardProps {
  children: ReactNode;
}

/**
 * Guards the app behind the `app:adt` privilege, with the semantics of `apps/admin` PrivilegeGuard.
 *
 * `useUserPrivilege()` starts with `isLoading === false` and `userPrivileges === null`, so on the
 * first frame loading must not be mistaken for a denial: `isResolved` also checks
 * `userPrivileges !== null`. A failed fetch (error set, privileges null) is resolved too and gets
 * its own panel, without a second toast (the provider already raised one). Denial raises one error
 * toast and renders a visually hidden polite live region with the full title and message.
 */
export const PrivilegeGuard: React.FC<PrivilegeGuardProps> = ({ children }) => {
  const { t } = useTranslation();
  const { addNotification } = useNotification();
  const { userPrivileges, isLoading, error } = useUserPrivilege();
  const isAuthorized = hasPrivilege(userPrivileges, APP_ADT_PRIVILEGE);
  const isResolved = !isLoading && (userPrivileges !== null || !!error);

  useEffect(() => {
    if (!isResolved || error) return;

    if (!isAuthorized) {
      addNotification({
        title: t('INPATIENT_SHELL_ACCESS_DENIED_TITLE'),
        message: t('INPATIENT_SHELL_ACCESS_DENIED_MESSAGE'),
        type: 'error',
      });
    }
  }, [isResolved, error, isAuthorized, addNotification, t]);

  if (!isResolved) {
    return <Loading testId="inpatient-privilege-guard-loading-test-id" />;
  }

  if (error) {
    return (
      <GuardPanel
        id="inpatient-privilege-check-failed"
        testId="inpatient-privilege-check-failed-test-id"
        titleKey="INPATIENT_SHELL_PRIVILEGE_CHECK_FAILED_TITLE"
        messageKey="INPATIENT_SHELL_PRIVILEGE_CHECK_FAILED_MESSAGE"
      />
    );
  }

  if (!isAuthorized) {
    return (
      <GuardPanel
        id="inpatient-access-denied"
        testId="inpatient-access-denied-test-id"
        titleKey="INPATIENT_SHELL_ACCESS_DENIED_TITLE"
        messageKey="INPATIENT_SHELL_ACCESS_DENIED_MESSAGE"
      />
    );
  }

  return children;
};
