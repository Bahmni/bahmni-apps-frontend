import { GuardPanel } from '../GuardPanel';

/** Blocking state for a user without an active provider (legacy parity, FR-SHELL-027/031). */
export const NoProviderState = () => (
  <GuardPanel
    id="inpatient-no-provider"
    testId="inpatient-no-provider-test-id"
    titleKey="INPATIENT_SHELL_NO_PROVIDER_TITLE"
    messageKey="YOU_HAVE_NOT_BEEN_SETUP_PROVIDER"
  />
);
