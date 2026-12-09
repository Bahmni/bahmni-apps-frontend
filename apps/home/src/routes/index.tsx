import { LOCATION_ROUTE_SEGMENT, LOGIN_ROUTE_SEGMENT } from '@bahmni/services';
import { lazy } from 'react';
import { Navigate, Route } from 'react-router';
import { AuthenticatedLayout } from '../components/AuthenticatedLayout';
import { Routes, RouteConfig } from './model';

const HomePage = lazy(() =>
  import('../components/HomePage').then((module) => ({
    default: module.HomePage,
  })),
);

const Credits = lazy(() =>
  import('../components/Credits').then((module) => ({
    default: module.Credits,
  })),
);

const LoginPage = lazy(() =>
  import('../components/LoginPage').then((module) => ({
    default: module.LoginPage,
  })),
);

const LocationPage = lazy(() =>
  import('../components/LocationPage').then((module) => ({
    default: module.LocationPage,
  })),
);

// Routes that require a logged-in user; rendered inside AuthenticatedLayout.
export const routes: Routes = [
  {
    path: '/',
    component: HomePage,
    name: 'Home',
  },
  {
    path: '/credits',
    component: Credits,
    name: 'Credits',
  },
];

// Routes that must work without a session; rendered outside
// AuthenticatedLayout. The location page lives here too: it decides for
// itself (from the server session) whether to send the user to /login or
// straight to Home, and must not trigger AuthenticatedLayout's providers
// before a location exists.
export const publicRoutes: Routes = [
  {
    path: LOGIN_ROUTE_SEGMENT,
    component: LoginPage,
    name: 'Login',
  },
  {
    path: LOCATION_ROUTE_SEGMENT,
    component: LocationPage,
    name: 'Location',
  },
];

const renderRoute = (route: RouteConfig) => (
  <Route key={route.path} path={route.path} element={<route.component />} />
);

export const renderRoutes = (
  authenticatedRoutes: Routes,
  unauthenticatedRoutes: Routes = [],
) => {
  return [
    ...unauthenticatedRoutes.map(renderRoute),
    <Route key="authenticated" element={<AuthenticatedLayout />}>
      {authenticatedRoutes.map(renderRoute)}
    </Route>,
    <Route key="not-found" path="*" element={<Navigate to="/" replace />} />,
  ];
};
