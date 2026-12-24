import { Loading } from '@bahmni/design-system';
import { LOGIN_ROUTE_PATH } from '@bahmni/services';
import { AppContextProvider } from '@bahmni/widgets';
import { lazy, Suspense } from 'react';
import { matchPath, Navigate, Route, Routes, useLocation } from 'react-router';

const HomeApp = lazy(() =>
  import('@bahmni/home-app').then((module) => ({ default: module.HomeApp })),
);
const NotFoundPage = lazy(() =>
  import('./NotFoundPage').then((module) => ({ default: module.NotFoundPage })),
);
const ClinicalApp = lazy(() =>
  import('@bahmni/clinical-app').then((module) => ({
    default: module.ClinicalApp,
  })),
);
const RegistrationApp = lazy(() =>
  import('@bahmni/registration-app').then((module) => ({
    default: module.RegistrationApp,
  })),
);
const AppointmentsApp = lazy(() =>
  import('@bahmni/appointments-app').then((module) => ({
    default: module.AppointmentsApp,
  })),
);
const PatientDocumentsApp = lazy(() =>
  import('@bahmni/patient-documents-app').then((module) => ({
    default: module.PatientDocumentsApp,
  })),
);
const AdminApp = lazy(() =>
  import('@bahmni/admin-app').then((module) => ({
    default: module.AdminApp,
  })),
);
const ReportsApp = lazy(() =>
  import('@bahmni/reports-app').then((module) => ({
    default: module.ReportsApp,
  })),
);
const InpatientManagementApp = lazy(() =>
  import('@bahmni/inpatient-management-app').then((module) => ({
    default: module.InpatientManagementApp,
  })),
);

export function App() {
  const { pathname } = useLocation();
  // matchPath applies the router's own rules (case-insensitive, optional
  // trailing slash), so this agrees with what the route table renders.
  const isLoginPage =
    matchPath({ path: LOGIN_ROUTE_PATH, end: true }, pathname) !== null;

  return (
    <AppContextProvider skipAuthenticatedCalls={isLoginPage}>
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route index element={<Navigate to="/home/" replace />} />
          <Route path="/home/*" element={<HomeApp />} />
          <Route path="/clinical/*" element={<ClinicalApp />} />
          <Route path="/registration/*" element={<RegistrationApp />} />
          <Route path="/appointments/*" element={<AppointmentsApp />} />
          <Route
            path="/patient-documents/*"
            element={<PatientDocumentsApp />}
          />
          <Route path="/admin/*" element={<AdminApp />} />
          <Route path="/reports/*" element={<ReportsApp />} />
          <Route
            path="/inpatient-management/*"
            element={<InpatientManagementApp />}
          />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </AppContextProvider>
  );
}

export default App;
