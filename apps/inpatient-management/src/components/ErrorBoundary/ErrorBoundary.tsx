import { Button } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import { Component, ReactNode } from 'react';
import styles from './styles/ErrorBoundary.module.scss';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

const ErrorBoundaryFallback = () => {
  const { t } = useTranslation();

  return (
    <div
      className={styles.fallback}
      role="alert"
      data-testid="inpatient-error-boundary-test-id"
    >
      <p>{t('INPATIENT_SHELL_ERROR_BOUNDARY_MESSAGE')}</p>
      <Button
        kind="primary"
        testId="inpatient-reload-button-test-id"
        onClick={() => globalThis.location.reload()}
      >
        {t('INPATIENT_SHELL_RELOAD')}
      </Button>
    </div>
  );
};

/** Catches render errors of a routed page; never shows the raw error (AD-12). */
export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  override state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override render() {
    if (this.state.hasError) {
      return <ErrorBoundaryFallback />;
    }
    return this.props.children;
  }
}
