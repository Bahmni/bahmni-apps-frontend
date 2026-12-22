import { useNotification, useUserPrivilege } from '@bahmni/widgets';
import { render, screen, waitFor } from '@testing-library/react';
import { axe } from 'jest-axe';
import { PrivilegeGuard } from '../PrivilegeGuard';

jest.mock('@bahmni/widgets', () => {
  const actual = jest.requireActual('@bahmni/widgets');
  return {
    ...actual,
    useUserPrivilege: jest.fn(),
    useNotification: jest.fn(),
    UserGlobalAction: () => <div data-testid="user-global-action-test-id" />,
  };
});

const mockUseUserPrivilege = useUserPrivilege as jest.MockedFunction<
  typeof useUserPrivilege
>;
const mockUseNotification = useNotification as jest.MockedFunction<
  typeof useNotification
>;

const privilegeState = (
  overrides: Partial<ReturnType<typeof useUserPrivilege>>,
): ReturnType<typeof useUserPrivilege> => ({
  userPrivileges: null,
  isLoading: false,
  error: null,
  setUserPrivileges: jest.fn(),
  setIsLoading: jest.fn(),
  setError: jest.fn(),
  ...overrides,
});

const renderGuard = () =>
  render(
    <PrivilegeGuard>
      <div data-testid="protected-content-test-id">Protected</div>
    </PrivilegeGuard>,
  );

describe('PrivilegeGuard', () => {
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

  it.each([
    ['the first frame with null privileges', {}],
    ['a provider that has not resolved the session yet', { isLoading: true }],
  ])(
    'BM-SHELL-11, BM-SHELL-15: shows Loading, not the denied panel and no children, for %s (the login redirect itself is UserPrivilegeProvider behaviour)',
    (_label, overrides) => {
      mockUseUserPrivilege.mockReturnValue(privilegeState(overrides));

      renderGuard();

      expect(
        screen.getByTestId('inpatient-privilege-guard-loading-test-id'),
      ).toBeInTheDocument();
      expect(
        screen.queryByTestId('inpatient-access-denied-test-id'),
      ).toBeNull();
      expect(screen.queryByTestId('protected-content-test-id')).toBeNull();
      expect(addNotification).not.toHaveBeenCalled();
    },
  );

  it('BM-SHELL-12, BM-SHELL-31: renders the children for a user holding app:adt but no Assign Beds, and raises no toast', () => {
    mockUseUserPrivilege.mockReturnValue(
      privilegeState({ userPrivileges: [{ uuid: 'p1', name: 'app:adt' }] }),
    );

    renderGuard();

    expect(screen.getByTestId('protected-content-test-id')).toBeInTheDocument();
    expect(addNotification).not.toHaveBeenCalled();
  });

  it('DEF-SHELL-01, BM-SHELL-13: without app:adt shows the denied status panel, one error toast and no children', async () => {
    mockUseUserPrivilege.mockReturnValue(
      privilegeState({
        userPrivileges: [{ uuid: 'p2', name: 'app:registration' }],
      }),
    );

    renderGuard();

    const panel = screen.getByTestId('inpatient-access-denied-test-id');
    expect(panel).toHaveAttribute('id', 'inpatient-access-denied');
    // An <output> exposes the live status role without an explicit role attribute.
    expect(screen.getByRole('status')).toBe(panel);
    expect(panel).toHaveTextContent('Access denied');
    expect(panel).toHaveTextContent('app:adt');
    expect(screen.queryByTestId('protected-content-test-id')).toBeNull();
    await waitFor(() => expect(addNotification).toHaveBeenCalledTimes(1));
    expect(addNotification).toHaveBeenCalledWith({
      title: 'Access denied',
      message: expect.stringContaining('app:adt'),
      type: 'error',
    });
  });

  it('BM-SHELL-14: a privilege fetch failure shows the check-failed panel without a guard toast or denied copy', () => {
    mockUseUserPrivilege.mockReturnValue(
      privilegeState({ error: new Error('fetch failed') }),
    );

    renderGuard();

    const panel = screen.getByTestId(
      'inpatient-privilege-check-failed-test-id',
    );
    expect(panel).toHaveAttribute('id', 'inpatient-privilege-check-failed');
    expect(panel).toHaveTextContent('Could not verify access');
    expect(screen.queryByText('Access denied')).toBeNull();
    expect(addNotification).not.toHaveBeenCalled();
  });

  it.each([
    ['denied', [{ uuid: 'p2', name: 'app:registration' }], null],
    ['check-failed', null, new Error('fetch failed')],
  ])(
    'BM-SHELL-26: the %s state has no axe violations',
    async (_label, userPrivileges, error) => {
      mockUseUserPrivilege.mockReturnValue(
        privilegeState({ userPrivileges, error }),
      );

      const { container } = renderGuard();

      expect(await axe(container)).toHaveNoViolations();
    },
  );
});
