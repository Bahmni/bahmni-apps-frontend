import { Navigate, useLocation } from 'react-router';
import { toAppPath } from '../domain/navigation';

interface SearchPreservingRedirectProps {
  /** A route pattern relative to the mount, e.g. `INPATIENT_ROUTES.queues`. */
  to: string;
}

/** Redirects (replacing the history entry) to `to` under the app mount while keeping the incoming query string (FR-SHELL-007). */
export const SearchPreservingRedirect = ({
  to,
}: SearchPreservingRedirectProps) => {
  const { search } = useLocation();

  return <Navigate replace to={{ pathname: toAppPath(to), search }} />;
};
