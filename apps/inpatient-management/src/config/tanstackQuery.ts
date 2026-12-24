import { QueryClientConfig } from '@tanstack/react-query';

export const queryClientConfig: QueryClientConfig = {
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      gcTime: 10 * 60 * 1000,
      retry: (failureCount) => {
        return failureCount < 2;
      },
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
      refetchOnMount: false,
      refetchOnReconnect: true,
      refetchOnWindowFocus: false,
      refetchIntervalInBackground: false,
    },
  },
};

/**
 * Options of every occupancy-bearing query (wards, ward, bed, patientBed, roomList, queue rows):
 * the shared default `refetchOnMount: false` with a 5 minute stale time is unsafe for live bed data.
 */
export const OCCUPANCY_QUERY_OPTIONS = {
  staleTime: 30_000,
  refetchOnMount: 'always' as const,
};
