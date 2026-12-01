import { LOGIN_ROUTE_SEGMENT } from '@bahmni/services';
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
// AuthenticatedLayout.
export const publicRoutes: Routes = [
  {
    path: LOGIN_ROUTE_SEGMENT,
    component: LoginPage,
    name: 'Login',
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
