import { render, screen } from '@testing-library/react';
import { Suspense } from 'react';
import { MemoryRouter, Routes } from 'react-router';
import { publicRoutes, renderRoutes, routes } from '..';

// Counts mounts of the authenticated layout. That layout is what mounts the
// providers which fetch the current user, so the login route must never mount
// it.
const mockLayoutMounted = jest.fn();
// jest.mock factories may only reference variables prefixed with `mock`.
const mockReactRouter = jest.requireActual('react-router');

jest.mock('../../components/AuthenticatedLayout', () => ({
  AuthenticatedLayout: () => {
    mockLayoutMounted();
    return (
      <div data-testid="authenticated-layout">
        <mockReactRouter.Outlet />
      </div>
    );
  },
}));

jest.mock('../../components/HomePage', () => ({
  HomePage: () => <div data-testid="home-page" />,
}));

jest.mock('../../components/Credits', () => ({
  Credits: () => <div data-testid="credits" />,
}));

jest.mock('../../components/LoginPage', () => ({
  LoginPage: () => <div data-testid="login-page" />,
}));

jest.mock('../../components/LocationPage', () => ({
  LocationPage: () => <div data-testid="location-page" />,
}));

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Suspense fallback={null}>
        <Routes>{renderRoutes(routes, publicRoutes)}</Routes>
      </Suspense>
    </MemoryRouter>,
  );

describe('home routes', () => {
  beforeEach(() => {
    mockLayoutMounted.mockClear();
  });

  describe('/login', () => {
    it('renders the login page', async () => {
      renderAt('/login');

      expect(await screen.findByTestId('login-page')).toBeInTheDocument();
    });

    it('does not mount the authenticated layout', async () => {
      renderAt('/login');

      await screen.findByTestId('login-page');
      expect(screen.queryByTestId('authenticated-layout')).toBeNull();
      expect(mockLayoutMounted).not.toHaveBeenCalled();
    });
  });

  describe('/location', () => {
    it('renders the location page', async () => {
      renderAt('/location');

      expect(await screen.findByTestId('location-page')).toBeInTheDocument();
    });

    it('does not mount the authenticated layout', async () => {
      renderAt('/location');

      await screen.findByTestId('location-page');
      expect(screen.queryByTestId('authenticated-layout')).toBeNull();
      expect(mockLayoutMounted).not.toHaveBeenCalled();
    });
  });

  describe.each([
    ['/', 'home-page'],
    ['/credits', 'credits'],
  ])('%s', (path, testId) => {
    it('renders inside the authenticated layout', async () => {
      renderAt(path);

      const page = await screen.findByTestId(testId);
      expect(screen.getByTestId('authenticated-layout')).toContainElement(page);
    });
  });

  it('redirects unknown paths to the home page', async () => {
    renderAt('/does-not-exist');

    expect(await screen.findByTestId('home-page')).toBeInTheDocument();
  });

  it('declares / and /credits as authenticated routes and /login, /location as public', () => {
    expect(routes.map((route) => route.path)).toEqual(['/', '/credits']);
    expect(publicRoutes.map((route) => route.path)).toEqual([
      '/login',
      '/location',
    ]);
  });
});
