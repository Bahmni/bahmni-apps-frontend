import { NotificationProvider } from '@bahmni/widgets';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { axe } from 'jest-axe';
import { Suspense } from 'react';
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigationType,
} from 'react-router';
import { settleQueries } from '../../__tests__/settle';
import { renderRoutes, routes } from '../index';

jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  UserGlobalAction: () => <div data-testid="user-global-action-test-id" />,
  // The details panel of the Bed Management page reads the user's privileges (Edit Bed Tags, spec 004).
  useUserPrivilege: () => ({ userPrivileges: [] }),
}));
jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getFormattedPatientById: jest.fn().mockResolvedValue({
    id: 'abc-uuid',
    fullName: 'Name',
    identifier: 'ID',
    gender: 'female',
    birthDate: '1990-01-01',
  }),
}));

// The Bed Management page renders the Ward View, which reads the wards through the 002 hooks.
jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getAdmissionLocations: jest.fn().mockResolvedValue([]),
  getAdmissionLocationDetail: jest.fn(),
  // A bed without a location: it gives the Ward View no ward or room context (as the unreadable bed did before).
  getBedById: jest.fn().mockResolvedValue({ bedId: 9, bedNumber: 'B9' }),
  getBedsByPatient: jest.fn().mockResolvedValue([]),
  // The Patient Queues page reads the queue definitions (spec 005); no queue is configured here, the page only has to render.
  fetchAppExtensions: jest.fn().mockResolvedValue({}),
}));

jest.mock('../../providers/inpatientConfig', () => ({
  useInpatientConfig: () => ({
    inpatientConfig: { enableIPDFeature: false },
    isLoading: false,
    error: null,
  }),
}));

const LocationDisplay = () => {
  const location = useLocation();
  const navigationType = useNavigationType();
  return (
    <div
      data-testid="location"
      data-navigation-type={navigationType}
    >{`${location.pathname}${location.search}`}</div>
  );
};

// The distro mounts the app at /inpatient-management/* (distro/src/app/app.tsx); the tests mount it the same way.
const MOUNT = '/inpatient-management';

const renderAt = (entry: string) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const view = render(
    <QueryClientProvider client={client}>
      <NotificationProvider>
        <MemoryRouter
          initialEntries={[`${MOUNT}${entry === '/' ? '' : entry}`]}
        >
          <LocationDisplay />
          <Suspense fallback={<div>loading</div>}>
            <Routes>
              <Route
                path={`${MOUNT}/*`}
                element={<Routes>{renderRoutes(routes)}</Routes>}
              />
            </Routes>
          </Suspense>
        </MemoryRouter>
      </NotificationProvider>
    </QueryClientProvider>,
  );
  return { ...view, client };
};

const currentLocation = () => screen.getByTestId('location').textContent;

describe('routes', () => {
  it('BM-SHELL-03: entering at /inpatient-management replaces the entry with /inpatient-management/ward-management/queues and renders the queues page', async () => {
    const { client } = renderAt('/');

    expect(
      await screen.findByTestId('inpatient-queues-page-test-id'),
    ).toBeInTheDocument();
    await settleQueries(client);
    const location = screen.getByTestId('location');
    expect(currentLocation()).toBe(`${MOUNT}/ward-management/queues`);
    expect(location).toHaveAttribute('data-navigation-type', 'REPLACE');
    expect(screen.getByRole('tab', { name: 'Patient Queues' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('BM-SHELL-04: /inpatient-management/ward-management?x=1 redirects to .../ward-management/queues?x=1 keeping the query string', async () => {
    const { client } = renderAt('/ward-management?x=1');

    expect(
      await screen.findByTestId('inpatient-queues-page-test-id'),
    ).toBeInTheDocument();
    await settleQueries(client);
    expect(currentLocation()).toBe(`${MOUNT}/ward-management/queues?x=1`);
  });

  it('BM-SHELL-05: an unknown URL under /inpatient-management lands on .../ward-management/queues with the entry replaced and the query kept', async () => {
    const { client } = renderAt('/does/not/exist?x=1');

    expect(
      await screen.findByTestId('inpatient-queues-page-test-id'),
    ).toBeInTheDocument();
    await settleQueries(client);
    expect(currentLocation()).toBe(`${MOUNT}/ward-management/queues?x=1`);
    expect(screen.getByTestId('location')).toHaveAttribute(
      'data-navigation-type',
      'REPLACE',
    );
  });

  it('BM-SHELL-08: the bed deep link renders the beds route with bedId 9 and the search params intact', async () => {
    const { client } = renderAt(
      '/ward-management/beds/bed/9?ward=W1&room=Room-1',
    );

    const page = await screen.findByTestId('inpatient-beds-page-test-id');
    await settleQueries(client);
    expect(page).toHaveAttribute('data-bed-id', '9');
    expect(currentLocation()).toBe(
      `${MOUNT}/ward-management/beds/bed/9?ward=W1&room=Room-1`,
    );
  });

  it('BM-SHELL-09: the patient deep link renders the beds route with the patient uuid', async () => {
    const { client } = renderAt('/ward-management/beds/patient/abc-uuid');

    const page = await screen.findByTestId('inpatient-beds-page-test-id');
    await settleQueries(client);
    expect(page).toHaveAttribute('data-patient-uuid', 'abc-uuid');
  });

  it.each([['/ward-management/queues'], ['/ward-management/beds']])(
    'BM-SHELL-26: the routed page %s inside the layout has no axe violations',
    async (entry) => {
      const { container, client } = renderAt(entry);
      await screen.findByRole('heading', { level: 1, name: 'Ward Management' });
      await settleQueries(client);

      expect(await axe(container)).toHaveNoViolations();
    },
  );
});
