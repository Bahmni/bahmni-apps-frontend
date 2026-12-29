import { Content, Loading, initFontAwesome } from '@bahmni/design-system';
import { initAppI18n, useTranslation } from '@bahmni/services';
import {
  ActivePractitionerProvider,
  NotificationProvider,
  NotificationServiceComponent,
  UserActionProvider,
  UserPrivilegeProvider,
} from '@bahmni/widgets';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { Suspense, useEffect, useState } from 'react';
import { Routes } from 'react-router';
import styles from './App.module.scss';
import { PractitionerGuard } from './components/PractitionerGuard';
import { PrivilegeGuard } from './components/PrivilegeGuard';
import { queryClientConfig } from './config/tanstackQuery';
import { BAHMNI_INPATIENT_MANAGEMENT_NAMESPACE } from './constants/app';
import { useDocumentTitle } from './hooks/useDocumentTitle';
import { InpatientConfigProvider } from './providers/inpatientConfig';
import { routes, renderRoutes } from './routes';

const queryClient = new QueryClient(queryClientConfig);

/** Sets the translated document title once i18n is ready, so blocked states keep it too (FR-SHELL-022). */
const DocumentTitle = () => {
  const { t } = useTranslation();
  useDocumentTitle(t('INPATIENT_SHELL_BREADCRUMB_APP'));
  return null;
};

export function App() {
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    const initializeApp = async () => {
      try {
        await initAppI18n(BAHMNI_INPATIENT_MANAGEMENT_NAMESPACE);
      } catch {
        // The English bundle is the fallback: the app renders even if the locale cannot be loaded.
      }
      initFontAwesome();
      setIsInitialized(true);
    };

    void initializeApp();
  }, []);

  if (!isInitialized) {
    return <Loading />;
  }
  return (
    <Content className={styles.content}>
      <DocumentTitle />
      <QueryClientProvider client={queryClient}>
        <NotificationProvider>
          <UserPrivilegeProvider>
            <ActivePractitionerProvider>
              <UserActionProvider>
                <NotificationServiceComponent />
                <Suspense fallback={<Loading />}>
                  <PrivilegeGuard>
                    <PractitionerGuard>
                      <InpatientConfigProvider>
                        <Routes>{renderRoutes(routes)}</Routes>
                      </InpatientConfigProvider>
                    </PractitionerGuard>
                  </PrivilegeGuard>
                </Suspense>
                <ReactQueryDevtools initialIsOpen={false} />
              </UserActionProvider>
            </ActivePractitionerProvider>
          </UserPrivilegeProvider>
        </NotificationProvider>
      </QueryClientProvider>
    </Content>
  );
}

export default App;
