import { initFontAwesome, Loading } from '@bahmni/design-system';
import { initAppI18n, initializeAuditListener } from '@bahmni/services';
import {
  NotificationProvider,
  NotificationServiceComponent,
} from '@bahmni/widgets';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { Suspense, useEffect, useState } from 'react';
import { Routes } from 'react-router';
import { queryClientConfig } from './config/tanstackQuery';
import { HOME_NAMESPACE } from './constants/app';
import { routes, publicRoutes, renderRoutes } from './routes';

const queryClient = new QueryClient(queryClientConfig);

export function App() {
  const [isInitialized, setIsInitialized] = useState(false);

  // Without this, audit events dispatched in this app (e.g. the location
  // page's USER_LOGIN_LOCATION_SUCCESS/FAILED) have no listener and are
  // silently dropped — every other app wires this up the same way.
  useEffect(() => {
    return initializeAuditListener();
  }, []);

  useEffect(() => {
    const initializeApp = async () => {
      try {
        await initAppI18n(HOME_NAMESPACE);
        initFontAwesome();
        setIsInitialized(true);
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error('Failed to initialize app:', error);
        setIsInitialized(true);
      }
    };
    void initializeApp();
  }, []);

  if (!isInitialized) {
    return <Loading />;
  }

  // Only what every route needs lives here. The providers that fetch the
  // current user sit in AuthenticatedLayout, so the public login route does not
  // trigger authenticated requests.
  return (
    <QueryClientProvider client={queryClient}>
      <NotificationProvider>
        <NotificationServiceComponent />
        <Suspense fallback={<Loading />}>
          <Routes>{renderRoutes(routes, publicRoutes)}</Routes>
        </Suspense>
        <ReactQueryDevtools initialIsOpen={false} />
      </NotificationProvider>
    </QueryClientProvider>
  );
}

export default App;
