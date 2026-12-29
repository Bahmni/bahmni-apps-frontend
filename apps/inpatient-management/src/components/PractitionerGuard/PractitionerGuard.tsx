import { Loading } from '@bahmni/design-system';
import { useActivePractitioner } from '@bahmni/widgets';
import { ReactNode } from 'react';
import { NO_PROVIDER_ERROR_MESSAGE } from '../../constants/app';
import { GuardPanel } from '../GuardPanel';
import { NoProviderState } from './NoProviderState';

interface PractitionerGuardProps {
  children: ReactNode;
}

/**
 * Blocks the app for a user without an active provider (the legacy app rejected such logins).
 * Loading never flashes a blocking state; a user-details or network failure is the check-failed
 * panel, not the no-provider one. Inside the guard `practitioner` is non-null.
 */
export const PractitionerGuard = ({ children }: PractitionerGuardProps) => {
  const { practitioner, loading, error } = useActivePractitioner();

  if (loading) {
    return <Loading testId="inpatient-practitioner-guard-loading-test-id" />;
  }

  if (error?.message === NO_PROVIDER_ERROR_MESSAGE) {
    return <NoProviderState />;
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

  if (practitioner === null) {
    return <Loading testId="inpatient-practitioner-guard-loading-test-id" />;
  }

  return children;
};
