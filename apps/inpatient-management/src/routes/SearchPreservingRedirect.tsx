import { Navigate, useLocation } from 'react-router';

interface SearchPreservingRedirectProps {
  to: string;
}

/** Redirects (replacing the history entry) to `to` while keeping the incoming query string (FR-SHELL-007). */
export const SearchPreservingRedirect = ({
  to,
}: SearchPreservingRedirectProps) => {
  const { search } = useLocation();

  return <Navigate replace to={{ pathname: to, search }} />;
};
