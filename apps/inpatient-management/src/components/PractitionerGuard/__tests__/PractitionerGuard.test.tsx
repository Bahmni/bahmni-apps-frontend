import { Provider, logout } from '@bahmni/services';
import { useActivePractitioner, useNotification } from '@bahmni/widgets';
import { render, screen } from '@testing-library/react';
import { axe } from 'jest-axe';
import { PractitionerGuard } from '../PractitionerGuard';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  logout: jest.fn(),
}));

jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  useActivePractitioner: jest.fn(),
  useNotification: jest.fn(),
  UserGlobalAction: () => <div data-testid="user-global-action-test-id" />,
}));

const mockUseActivePractitioner = useActivePractitioner as jest.MockedFunction<
  typeof useActivePractitioner
>;
const mockUseNotification = useNotification as jest.MockedFunction<
  typeof useNotification
>;

const practitioner = { uuid: 'prov-1', display: 'Dr A' } as unknown as Provider;

const state = (
  overrides: Partial<ReturnType<typeof useActivePractitioner>>,
): ReturnType<typeof useActivePractitioner> => ({
  practitioner: null,
  user: null,
  loading: false,
  error: null,
  refetch: jest.fn(),
  ...overrides,
});

const renderGuard = () =>
  render(
    <PractitionerGuard>
      <div data-testid="protected-content-test-id">Protected</div>
    </PractitionerGuard>,
  );

describe('PractitionerGuard', () => {
  const addNotification = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseNotification.mockReturnValue({
      notifications: [],
      addNotification,
      removeNotification: jest.fn(),
      clearAllNotifications: jest.fn(),
    });
  });

  it('BM-SHELL-36: shows Loading while the practitioner is loading, with no panel and no children', () => {
    mockUseActivePractitioner.mockReturnValue(state({ loading: true }));

    renderGuard();

    expect(
      screen.getByTestId('inpatient-practitioner-guard-loading-test-id'),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('inpatient-no-provider-test-id')).toBeNull();
    expect(screen.queryByTestId('protected-content-test-id')).toBeNull();
  });

  it('BM-SHELL-36: a settled state without practitioner and without error is still treated as loading, never as the app', () => {
    mockUseActivePractitioner.mockReturnValue(state({}));

    renderGuard();

    expect(
      screen.getByTestId('inpatient-practitioner-guard-loading-test-id'),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('inpatient-no-provider-test-id')).toBeNull();
    expect(screen.queryByTestId('protected-content-test-id')).toBeNull();
  });

  it('DEF-SHELL-20, BM-SHELL-35: a user without an active provider sees the no-provider panel, no toast, no children', () => {
    mockUseActivePractitioner.mockReturnValue(
      state({ error: new Error('ERROR_FETCHING_PRACTITIONERS_DETAILS') }),
    );

    renderGuard();

    const panel = screen.getByTestId('inpatient-no-provider-test-id');
    expect(panel).toHaveAttribute('id', 'inpatient-no-provider');
    // An <output> exposes the live status role without an explicit role attribute.
    expect(screen.getByRole('status')).toBe(panel);
    expect(panel).toHaveAttribute('aria-live', 'polite');
    expect(panel).toHaveTextContent('No provider assigned');
    expect(panel).toHaveTextContent(
      'You have not been setup as a Provider, please contact administrator.',
    );
    expect(screen.queryByTestId('protected-content-test-id')).toBeNull();
    expect(addNotification).not.toHaveBeenCalled();
    expect(logout).not.toHaveBeenCalled();
  });

  it.each([
    ['a missing user', new Error('ERROR_FETCHING_USER_DETAILS')],
    ['a network error', new Error('Network Error')],
  ])(
    'BM-SHELL-37: %s shows the check-failed panel, not the no-provider panel',
    (_label, error) => {
      mockUseActivePractitioner.mockReturnValue(state({ error }));

      renderGuard();

      const panel = screen.getByTestId(
        'inpatient-privilege-check-failed-test-id',
      );
      expect(panel).toHaveTextContent('Could not verify access');
      expect(screen.queryByTestId('inpatient-no-provider-test-id')).toBeNull();
      expect(screen.queryByTestId('protected-content-test-id')).toBeNull();
    },
  );

  it('FR-SHELL-027: a non-null practitioner renders the children', () => {
    mockUseActivePractitioner.mockReturnValue(state({ practitioner }));

    renderGuard();

    expect(screen.getByTestId('protected-content-test-id')).toBeInTheDocument();
  });

  it('BM-SHELL-26: the no-provider state has no axe violations', async () => {
    mockUseActivePractitioner.mockReturnValue(
      state({ error: new Error('ERROR_FETCHING_PRACTITIONERS_DETAILS') }),
    );

    const { container } = renderGuard();

    expect(await axe(container)).toHaveNoViolations();
  });
});
