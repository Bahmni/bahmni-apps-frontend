import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { useBedViewMode } from '../../../providers/bedViewMode';
import { useInpatientConfig } from '../../../providers/inpatientConfig';
import { AppLayout } from '../AppLayout';

jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  UserGlobalAction: () => (
    <button type="button" data-testid="user-global-action-test-id">
      user
    </button>
  ),
}));

jest.mock('../../../providers/inpatientConfig', () => ({
  useInpatientConfig: jest.fn(),
}));

const mockUseInpatientConfig = useInpatientConfig as jest.Mock;

const configWith = (enableIPDFeature?: boolean) =>
  mockUseInpatientConfig.mockReturnValue({
    inpatientConfig: { enableIPDFeature },
    isLoading: false,
    error: null,
  });

const LocationDisplay = () => {
  const location = useLocation();
  return (
    <div data-testid="location" data-key={location.key}>
      {`${location.pathname}${location.search}`}
    </div>
  );
};

const ViewModeConsumer = ({ label }: { label: string }) => {
  const { view, setView } = useBedViewMode();
  return (
    <div>
      <button type="button" onClick={() => setView('list')}>
        {`${label}-set-list`}
      </button>
      <span data-testid="view-mode">{view}</span>
    </div>
  );
};

// The distro mounts the app at /inpatient-management/* (distro/src/app/app.tsx); the tests mount it the same way.
const MOUNT = '/inpatient-management';

const renderLayout = (entry = '/ward-management/queues') =>
  render(
    <MemoryRouter initialEntries={[`${MOUNT}${entry}`]}>
      <LocationDisplay />
      <Routes>
        <Route
          path={`${MOUNT}/*`}
          element={
            <Routes>
              <Route element={<AppLayout />}>
                <Route
                  path="/ward-management/queues"
                  element={<ViewModeConsumer label="queues" />}
                />
                <Route
                  path="/ward-management/beds"
                  element={<ViewModeConsumer label="beds" />}
                />
                <Route
                  path="/ward-management/beds/patient/:patientUuid"
                  element={<ViewModeConsumer label="patient" />}
                />
              </Route>
            </Routes>
          }
        />
      </Routes>
    </MemoryRouter>,
  );

const currentLocation = () => screen.getByTestId('location').textContent;
const locationKey = () =>
  screen.getByTestId('location').getAttribute('data-key');

describe('AppLayout hand-offs and responsive behaviour', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    configWith(true);
  });

  describe('hand-offs and responsive behaviour', () => {
    const originalLocation = globalThis.location;
    const assign = jest.fn();
    const originalInnerWidth = window.innerWidth;

    beforeEach(() => {
      assign.mockClear();
      delete (globalThis as unknown as { location: unknown }).location;
      (
        globalThis as unknown as {
          location: { assign: jest.Mock; origin: string };
        }
      ).location = { assign, origin: 'https://bahmni.example.org' };
    });

    afterEach(() => {
      (globalThis as unknown as { location: Location }).location =
        originalLocation;
      window.innerWidth = originalInnerWidth;
    });

    it('BM-SHELL-21, BM-LINK-23: clicking IPD Care calls location.assign once with IPD_CARE_URL and does not navigate in the router', async () => {
      const user = userEvent.setup();
      renderLayout();
      const before = locationKey();

      await user.click(screen.getByTestId('sidenav-item-ipd-care'));

      expect(assign).toHaveBeenCalledTimes(1);
      expect(assign).toHaveBeenCalledWith(
        '/bahmni/bedmanagement/#/home/careViewDashboard',
      );
      expect(currentLocation()).toBe(`${MOUNT}/ward-management/queues`);
      expect(locationKey()).toBe(before);
    });

    it('BM-SHELL-32: at a viewport of 1056 px the rail is expanded', () => {
      window.innerWidth = 1056;

      renderLayout();

      expect(screen.getByTestId('side-nav').className).toMatch(/--expanded/);
    });

    it('BM-SHELL-25, BM-SHELL-32: at a viewport of 1055 px the rail is icon-only', () => {
      window.innerWidth = 1055;

      renderLayout();

      expect(screen.getByTestId('side-nav').className).not.toMatch(
        /--expanded/,
      );
    });
  });

  it('BM-SHELL-30: a page that throws shows the error boundary while the header and rail remain', () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const Boom = () => {
      throw new Error('boom');
    };

    render(
      <MemoryRouter initialEntries={[`${MOUNT}/ward-management/queues`]}>
        <Routes>
          <Route
            path={`${MOUNT}/*`}
            element={
              <Routes>
                <Route element={<AppLayout />}>
                  <Route path="/ward-management/queues" element={<Boom />} />
                </Route>
              </Routes>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(
      screen.getByTestId('inpatient-error-boundary-test-id'),
    ).toBeVisible();
    expect(screen.getByTestId('side-nav')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Patient Queues' })).toBeVisible();
    errorSpy.mockRestore();
  });
});
