import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { useEffect, type ReactNode } from 'react';
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
  type NavigateFunction,
} from 'react-router';
import type { BedToolbarSlots } from '../../components/BedToolbar';
import { INPATIENT_ROUTES } from '../../constants/routes';
import { toAppPath } from '../../domain/navigation';
import {
  BedViewModeProvider,
  useBedViewMode,
} from '../../providers/bedViewMode';
import type { InpatientConfig } from '../../providers/inpatientConfig/models';
import { BedManagementPage } from '../BedManagementPage';
import { ConfigProvider, inpatientConfig } from './bedPageFixtures';

export interface Probe {
  url: string;
  navigate: NavigateFunction;
}

/** Puts the page in list view, as the toggle of the toolbar does. */
export const ListMode = () => {
  const { setView } = useBedViewMode();
  useEffect(() => setView('list'), [setView]);
  return null;
};

export interface PageOptions extends BedToolbarSlots {
  extra?: ReactNode;
  /** `null`: the deployment config is not available. */
  config?: Partial<InpatientConfig> | null;
}

export const renderBedPage = (
  url: string,
  { extra, config, printAction }: PageOptions = {},
) => {
  const probe = {} as Probe;
  const LocationProbe = () => {
    const { pathname, search } = useLocation();
    probe.url = `${pathname}${search}`;
    probe.navigate = useNavigate();
    return null;
  };
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const view = render(
    <QueryClientProvider client={client}>
      <ConfigProvider config={config === null ? null : inpatientConfig(config)}>
        <MemoryRouter initialEntries={[url]}>
          <BedViewModeProvider>
            <Routes>
              {[
                INPATIENT_ROUTES.beds,
                INPATIENT_ROUTES.bedById,
                INPATIENT_ROUTES.bedByPatient,
              ].map((path) => (
                <Route
                  key={path}
                  path={toAppPath(path)}
                  element={
                    <>
                      <BedManagementPage printAction={printAction} />
                      {extra}
                    </>
                  }
                />
              ))}
            </Routes>
            <LocationProbe />
          </BedViewModeProvider>
        </MemoryRouter>
      </ConfigProvider>
    </QueryClientProvider>,
  );
  return Object.assign(probe, {
    unmount: view.unmount,
    client,
    container: view.container,
  });
};
