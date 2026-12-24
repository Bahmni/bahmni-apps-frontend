import { act, render, screen } from '@testing-library/react';
import { BrowserRouter, MemoryRouter } from 'react-router';

import App from '../app';

// Lazy-loaded pages are mocked so Suspense resolves synchronously.
// These mocks test that distro wires routes correctly — not what's inside each page.
jest.mock('@bahmni/home-app', () => ({
  HomeApp: () => <main data-testid="index-page" />,
}));

jest.mock('@bahmni/patient-documents-app', () => ({
  PatientDocumentsApp: () => <div data-testid="patient-documents-page" />,
}));

jest.mock('@bahmni/admin-app', () => ({
  AdminApp: () => <div data-testid="admin-page" />,
}));

jest.mock('@bahmni/reports-app', () => ({
  ReportsApp: () => <div data-testid="reports-page" />,
}));

jest.mock('@bahmni/inpatient-management-app', () => ({
  InpatientManagementApp: () => <div data-testid="inpatient-management-page" />,
}));

jest.mock('@bahmni/widgets', () => ({
  AppContextProvider: ({
    children,
    skipAuthenticatedCalls,
  }: {
    children: React.ReactNode;
    skipAuthenticatedCalls?: boolean;
  }) => (
    <div
      data-testid="app-context"
      data-skip-authenticated-calls={String(skipAuthenticatedCalls)}
    >
      {children}
    </div>
  ),
  CommandPaletteProvider: ({ children }: { children: React.ReactNode }) =>
    children,
}));

describe('App', () => {
  describe('AppContextProvider', () => {
    const renderAt = async (path: string) => {
      render(
        <MemoryRouter initialEntries={[path]}>
          <App />
        </MemoryRouter>,
      );
      await act(async () => {});
      return screen.getByTestId('app-context');
    };

    it.each(['/home/login', '/home/login/', '/home/Login'])(
      'skips authenticated calls on the login page (%s)',
      async (path) => {
        expect(await renderAt(path)).toHaveAttribute(
          'data-skip-authenticated-calls',
          'true',
        );
      },
    );

    it.each(['/home/', '/admin/login', '/home/loginx', '/home/login/extra'])(
      'keeps authenticated calls on %s',
      async (path) => {
        expect(await renderAt(path)).toHaveAttribute(
          'data-skip-authenticated-calls',
          'false',
        );
      },
    );
  });

  it('renders the index route', async () => {
    render(
      <BrowserRouter>
        <App />
      </BrowserRouter>,
    );

    await act(async () => {});

    expect(screen.getByRole('main')).toBeInTheDocument();
  });

  it('redirects root / to /home/', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    await act(async () => {});

    expect(screen.getByTestId('index-page')).toBeInTheDocument();
  });

  it('renders the patient-documents route', async () => {
    render(
      <MemoryRouter initialEntries={['/patient-documents/']}>
        <App />
      </MemoryRouter>,
    );

    await act(async () => {});

    expect(screen.getByTestId('patient-documents-page')).toBeInTheDocument();
  });

  it('renders the admin route lazily', async () => {
    render(
      <MemoryRouter initialEntries={['/admin/']}>
        <App />
      </MemoryRouter>,
    );
    await act(async () => {});
    expect(screen.getByTestId('admin-page')).toBeInTheDocument();
  });

  it('renders the reports route', async () => {
    render(
      <MemoryRouter initialEntries={['/reports/']}>
        <App />
      </MemoryRouter>,
    );

    await act(async () => {});
    expect(screen.getByTestId('reports-page')).toBeInTheDocument();
  });

  it('FR-SHELL-001: renders the inpatient-management route lazily', async () => {
    render(
      <MemoryRouter initialEntries={['/inpatient-management/']}>
        <App />
      </MemoryRouter>,
    );

    await act(async () => {});
    expect(screen.getByTestId('inpatient-management-page')).toBeInTheDocument();
  });
});
