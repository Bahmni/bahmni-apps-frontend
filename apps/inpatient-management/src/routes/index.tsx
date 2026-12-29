import { lazy } from 'react';
import { Route } from 'react-router';
import { AppLayout } from '../components/AppLayout';
import { INPATIENT_ROUTES } from '../constants/routes';
import { Routes, RouteConfig } from './model';
import { SearchPreservingRedirect } from './SearchPreservingRedirect';

const QueuesPage = lazy(() =>
  import('../pages/QueuesPage').then((module) => ({
    default: module.QueuesPage,
  })),
);

const BedManagementPage = lazy(() =>
  import('../pages/BedManagementPage').then((module) => ({
    default: module.BedManagementPage,
  })),
);

export const routes: Routes = [
  {
    path: INPATIENT_ROUTES.queues,
    component: QueuesPage,
    name: 'Queues',
  },
  {
    path: INPATIENT_ROUTES.beds,
    component: BedManagementPage,
    name: 'Beds',
  },
  {
    path: INPATIENT_ROUTES.bedById,
    component: BedManagementPage,
    name: 'BedById',
  },
  {
    path: INPATIENT_ROUTES.bedByPatient,
    component: BedManagementPage,
    name: 'BedByPatient',
  },
];

export const renderRoutes = (routeConfigs: Routes) => {
  return [
    <Route
      key="root"
      path={INPATIENT_ROUTES.root}
      element={<SearchPreservingRedirect to={INPATIENT_ROUTES.queues} />}
    />,
    <Route
      key="ward-management"
      path={INPATIENT_ROUTES.wardManagement}
      element={<SearchPreservingRedirect to={INPATIENT_ROUTES.queues} />}
    />,
    <Route key="layout" element={<AppLayout />}>
      {routeConfigs.map((route: RouteConfig) => (
        <Route
          key={route.path}
          path={route.path}
          element={<route.component />}
        />
      ))}
    </Route>,
    <Route
      key="not-found"
      path="*"
      element={<SearchPreservingRedirect to={INPATIENT_ROUTES.root} />}
    />,
  ];
};
