import { render, screen } from '@testing-library/react';
import { axe } from 'jest-axe';
import { Suspense } from 'react';
import {
  MemoryRouter,
  Routes,
  useLocation,
  useNavigationType,
} from 'react-router';
import { renderRoutes, routes } from '../index';

jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  UserGlobalAction: () => <div data-testid="user-global-action-test-id" />,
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

const renderAt = (entry: string) =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <LocationDisplay />
      <Suspense fallback={<div>loading</div>}>
        <Routes>{renderRoutes(routes)}</Routes>
      </Suspense>
    </MemoryRouter>,
  );

describe('routes', () => {
  it('BM-SHELL-03: entering at / replaces the entry with /ward-management/queues and renders the queues page', async () => {
    renderAt('/');

    expect(
      await screen.findByTestId('inpatient-queues-page-test-id'),
    ).toBeInTheDocument();
    const location = screen.getByTestId('location');
    expect(location).toHaveTextContent('/ward-management/queues');
    expect(location).toHaveAttribute('data-navigation-type', 'REPLACE');
    expect(screen.getByRole('tab', { name: 'Patient Queues' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('BM-SHELL-04: /ward-management?x=1 redirects to /ward-management/queues?x=1 keeping the query string', async () => {
    renderAt('/ward-management?x=1');

    expect(
      await screen.findByTestId('inpatient-queues-page-test-id'),
    ).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/ward-management/queues?x=1',
    );
  });

  it('BM-SHELL-05: an unknown URL lands on /ward-management/queues with the entry replaced and the query kept', async () => {
    renderAt('/does/not/exist?x=1');

    expect(
      await screen.findByTestId('inpatient-queues-page-test-id'),
    ).toBeInTheDocument();
    const location = screen.getByTestId('location');
    expect(location).toHaveTextContent('/ward-management/queues?x=1');
    expect(location).toHaveAttribute('data-navigation-type', 'REPLACE');
  });

  it('BM-SHELL-08: the bed deep link renders the beds route with bedId 9 and the search params intact', async () => {
    renderAt('/ward-management/beds/bed/9?ward=W1&room=Room-1');

    const page = await screen.findByTestId('inpatient-beds-page-test-id');
    expect(page).toHaveAttribute('data-bed-id', '9');
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/ward-management/beds/bed/9?ward=W1&room=Room-1',
    );
  });

  it('BM-SHELL-09: the patient deep link renders the beds route with the patient uuid', async () => {
    renderAt('/ward-management/beds/patient/abc-uuid');

    const page = await screen.findByTestId('inpatient-beds-page-test-id');
    expect(page).toHaveAttribute('data-patient-uuid', 'abc-uuid');
  });

  it.each([['/ward-management/queues'], ['/ward-management/beds']])(
    'BM-SHELL-26: the routed page %s inside the layout has no axe violations',
    async (entry) => {
      const { container } = renderAt(entry);
      await screen.findByRole('heading', { level: 1, name: 'Ward Management' });

      expect(await axe(container)).toHaveNoViolations();
    },
  );
});
