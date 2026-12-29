import { BAHMNI_HOME_PATH } from '@bahmni/services';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router';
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

const BackButton = () => {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate(-1)}>
      history-back
    </button>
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
      <BackButton />
    </MemoryRouter>,
  );

const currentLocation = () => screen.getByTestId('location').textContent;
const locationKey = () =>
  screen.getByTestId('location').getAttribute('data-key');

describe('AppLayout', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    configWith(true);
  });

  it('BM-SHELL-06: Enter on the Bed Management tab goes to /ward-management/beds and Back returns to Patient Queues', async () => {
    const user = userEvent.setup();
    renderLayout();

    const bedTab = screen.getByRole('tab', { name: 'Bed Management' });
    bedTab.focus();
    await user.keyboard('{Enter}');

    expect(currentLocation()).toBe(`${MOUNT}/ward-management/beds`);
    expect(screen.getByRole('tab', { name: 'Bed Management' })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    await user.click(screen.getByRole('button', { name: 'history-back' }));

    expect(currentLocation()).toBe(`${MOUNT}/ward-management/queues`);
    expect(screen.getByRole('tab', { name: 'Patient Queues' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('BM-SHELL-07: switching tabs is a clean navigation without a query string', async () => {
    const user = userEvent.setup();
    renderLayout('/ward-management/beds?ward=W1&room=Room-1');

    await user.click(screen.getByRole('tab', { name: 'Patient Queues' }));
    expect(currentLocation()).toBe(`${MOUNT}/ward-management/queues`);

    await user.click(screen.getByRole('tab', { name: 'Bed Management' }));
    expect(currentLocation()).toBe(`${MOUNT}/ward-management/beds`);
  });

  it('BM-SHELL-07: activating the already selected tab leaves the URL and history unchanged', async () => {
    const user = userEvent.setup();
    renderLayout('/ward-management/beds?ward=W1');
    const before = locationKey();

    await user.click(screen.getByRole('tab', { name: 'Bed Management' }));

    expect(currentLocation()).toBe(`${MOUNT}/ward-management/beds?ward=W1`);
    expect(locationKey()).toBe(before);
  });

  it('BM-SHELL-07: the Ward Management rail item is a no-op inside /ward-management/*', () => {
    renderLayout('/ward-management/beds?ward=W1');
    const before = locationKey();

    fireEvent.click(screen.getByTestId('sidenav-item-ward-management'));

    expect(currentLocation()).toBe(`${MOUNT}/ward-management/beds?ward=W1`);
    expect(locationKey()).toBe(before);
  });

  it('FR-SHELL-009: the Ward Management rail item navigates to /ward-management/queues from outside /ward-management/*', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={[`${MOUNT}/elsewhere`]}>
        <LocationDisplay />
        <Routes>
          <Route
            path={`${MOUNT}/*`}
            element={
              <Routes>
                <Route element={<AppLayout />}>
                  <Route path="/elsewhere" element={<div />} />
                  <Route path="/ward-management/queues" element={<div />} />
                </Route>
              </Routes>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(screen.getByTestId('sidenav-item-ward-management'));

    expect(currentLocation()).toBe(`${MOUNT}/ward-management/queues`);
  });

  it('BM-SHELL-20, BM-LINK-21: the IPD Care rail item is shown when enableIPDFeature is true', () => {
    renderLayout();

    expect(screen.getByTestId('sidenav-item-ipd-care')).toHaveTextContent(
      'IPD Care',
    );
    expect(
      screen.getByTestId('sidenav-item-ward-management'),
    ).toHaveTextContent('Ward Management');
  });

  it.each([[false], [undefined]])(
    'BM-SHELL-20, BM-LINK-22: the IPD Care rail item is absent from the DOM when enableIPDFeature is %s',
    (enableIPDFeature) => {
      configWith(enableIPDFeature);

      renderLayout();

      expect(screen.queryByTestId('sidenav-item-ipd-care')).toBeNull();
      expect(screen.queryByText('IPD Care')).toBeNull();
      expect(screen.getByTestId('sidenav-item-ward-management')).toBeVisible();
    },
  );

  it('BM-SHELL-27: keyboard focus visits the breadcrumb link, user menu, rail items, tabs, then main content', async () => {
    const user = userEvent.setup();
    renderLayout();

    const order: string[] = [];
    for (let step = 0; step < 6; step += 1) {
      await user.tab();
      const active = document.activeElement as HTMLElement;
      order.push(
        active.getAttribute('data-testid') ??
          active.getAttribute('role') ??
          active.textContent ??
          '',
      );
    }

    expect(order[0]).toMatch(/Home|breadcrumb/i);
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute(
      'href',
      BAHMNI_HOME_PATH,
    );
    expect(order[1]).toBe('user-global-action-test-id');
    expect(order[2]).toBe('sidenav-item-ipd-care');
    expect(order[3]).toBe('sidenav-item-ward-management');
    expect(order[4]).toBe('tab');
    expect(order[5]).toBe('queues-set-list');
  });

  it('BM-SHELL-28: after navigating, focus is on the page heading', async () => {
    const user = userEvent.setup();
    renderLayout();

    await user.click(screen.getByRole('tab', { name: 'Bed Management' }));

    const heading = screen.getByRole('heading', {
      level: 1,
      name: 'Ward Management',
    });
    expect(heading).toHaveFocus();
    expect(heading).toHaveAttribute('tabindex', '-1');
  });

  it('DEF-SHELL-07, BM-SHELL-42: /ward-management/beds/patient/P1 selects Bed Management and not Patient Queues', () => {
    renderLayout('/ward-management/beds/patient/P1');

    expect(screen.getByRole('tab', { name: 'Bed Management' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('tab', { name: 'Patient Queues' })).toHaveAttribute(
      'aria-selected',
      'false',
    );
  });

  it('FR-SHELL-025: the bed view mode survives a tab switch', async () => {
    const user = userEvent.setup();
    renderLayout();

    await user.click(screen.getByRole('button', { name: 'queues-set-list' }));
    expect(screen.getByTestId('view-mode')).toHaveTextContent('list');
    await user.click(screen.getByRole('tab', { name: 'Bed Management' }));

    expect(screen.getByTestId('view-mode')).toHaveTextContent('list');
  });
});
