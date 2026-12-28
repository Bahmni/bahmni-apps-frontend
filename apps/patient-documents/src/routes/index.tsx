import { lazy } from 'react';
import { Navigate, Route } from 'react-router';
import { Routes, RouteConfig } from './model';

const IndexPage = lazy(() =>
  import('../pages/Index').then((module) => ({ default: module.IndexPage })),
);

const QueuePage = lazy(() => import('../pages/list'));

export const routes: Routes = [
  {
    path: ':patientUuid',
    component: IndexPage,
    name: 'Index',
  },
  {
    path: '/',
    component: QueuePage,
    name: 'Queue',
  },
];

export const renderRoutes = (routeConfigs: Routes) => {
  return [
    ...routeConfigs.map((route: RouteConfig) => (
      <Route key={route.path} path={route.path} element={<route.component />} />
    )),
    <Route key="not-found" path="*" element={<Navigate to="/" replace />} />,
  ];
};
