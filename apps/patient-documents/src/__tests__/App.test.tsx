import {
  render,
  screen,
  waitForElementToBeRemoved,
} from '@testing-library/react';
import { StrictMode } from 'react';
import { MemoryRouter } from 'react-router';
import App from '../App';

jest.mock('@bahmni/services', () => ({
  initAppI18n: jest.fn().mockResolvedValue(undefined),
  initializeAuditListener: jest.fn(),
}));

jest.mock('@bahmni/design-system', () => ({
  Content: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  Loading: () => <div data-testid="loading" />,
  initFontAwesome: jest.fn(),
}));

jest.mock('@bahmni/widgets', () => ({
  NotificationProvider: ({ children }: { children: React.ReactNode }) =>
    children,
  NotificationServiceComponent: () => null,
  UserPrivilegeProvider: ({ children }: { children: React.ReactNode }) =>
    children,
  UserActionProvider: ({ children }: { children: React.ReactNode }) => children,
  ActivePractitionerProvider: ({ children }: { children: React.ReactNode }) =>
    children,
}));

jest.mock('../providers/patientDocumentsConfig', () => ({
  PatientDocumentsConfigProvider: ({
    children,
  }: {
    children: React.ReactNode;
  }) => children,
}));

jest.mock('../pages/list', () => ({
  __esModule: true,
  default: () => <div data-testid="queue-page" />,
}));

jest.mock('@tanstack/react-query-devtools', () => ({
  ReactQueryDevtools: () => null,
}));

describe('App', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders loading state before initialization', () => {
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    );
    expect(screen.getByTestId('loading')).toBeInTheDocument();
  });

  it('opens the patient documents queue at the app root', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );
    expect(await screen.findByTestId('queue-page')).toBeInTheDocument();
  });

  it('renders the app after initialization', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );
    await waitForElementToBeRemoved(() => screen.queryByTestId('loading'));
    expect(screen.queryByTestId('loading')).not.toBeInTheDocument();
  });

  it('renders the app even when initialization fails', async () => {
    const { initAppI18n } = jest.requireMock('@bahmni/services');
    initAppI18n.mockRejectedValueOnce(new Error('i18n failed'));

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );
    await waitForElementToBeRemoved(() => screen.queryByTestId('loading'));
    expect(screen.queryByTestId('loading')).not.toBeInTheDocument();
  });

  it('registers the audit listener on mount and removes it on unmount', () => {
    const { initializeAuditListener } = jest.requireMock('@bahmni/services');
    const cleanup = jest.fn();
    initializeAuditListener.mockReturnValue(cleanup);

    const { unmount } = render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    expect(initializeAuditListener).toHaveBeenCalledTimes(1);
    expect(cleanup).not.toHaveBeenCalled();

    unmount();

    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it('does not leak an audit-log listener when StrictMode double-invokes the mount effect', async () => {
    const { initializeAuditListener } = jest.requireMock('@bahmni/services');
    const cleanups: jest.Mock[] = [];
    initializeAuditListener.mockImplementation(() => {
      const cleanup = jest.fn();
      cleanups.push(cleanup);
      return cleanup;
    });

    render(
      <StrictMode>
        <MemoryRouter initialEntries={['/']}>
          <App />
        </MemoryRouter>
      </StrictMode>,
    );
    await waitForElementToBeRemoved(() => screen.queryByTestId('loading'));
    expect(cleanups.length).toBeGreaterThan(1);
    const cleanedUpCount = cleanups.filter(
      (cleanup) => cleanup.mock.calls.length > 0,
    ).length;
    expect(cleanedUpCount).toBe(cleanups.length - 1);
  });
});
