import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, type RenderResult } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { INPATIENT_ROUTES } from '../../../constants/routes';
import { layoutItem } from '../../../domain/__tests__/factories';
import { toAppPath } from '../../../domain/navigation';
import type {
  AdmissionLocationLayout,
  BedStatus,
} from '../../../services/ward';
import { WardView } from '../WardView';

export const BEDS = toAppPath(INPATIENT_ROUTES.beds);

export const ward = (uuid: string, name: string) => ({
  uuid,
  name,
  totalBeds: 0,
  occupiedBeds: 0,
});

export const WARDS = [
  ward('W-EMG', 'Emergency'),
  ward('W-GEN', 'General Ward'),
  ward('W-PED', 'Pediatric Ward'),
];

export interface RoomSpec {
  room: string;
  statuses: BedStatus[];
}

/** A ward layout answer: one layout item per status, ward totals from the statuses. */
export const layout = (
  uuid: string,
  name: string,
  rooms: RoomSpec[],
): AdmissionLocationLayout => {
  let bedId = 0;
  const bedLayouts = rooms.flatMap(({ room, statuses }, row) =>
    statuses.map((status, column) => {
      bedId += 1;
      return layoutItem({
        rowNumber: row + 1,
        columnNumber: column + 1,
        bedId,
        bedUuid: `bed-${bedId}`,
        bedNumber: `B${bedId}`,
        status,
        roomName: room,
      });
    }),
  );
  return {
    uuid,
    name,
    totalBeds: bedLayouts.length,
    occupiedBeds: bedLayouts.filter((item) => item.status === 'OCCUPIED')
      .length,
    bedLayouts,
  };
};

export const available = (count: number): BedStatus[] =>
  Array<BedStatus>(count).fill('AVAILABLE');

export const GENERAL = layout('W-GEN', 'General Ward', [
  { room: 'General Ward Room-1', statuses: available(5) },
]);

const LocationProbe = ({
  onLocation,
}: {
  onLocation: (path: string) => void;
}) => {
  const { pathname, search } = useLocation();
  onLocation(`${pathname}${search}`);
  return null;
};

// Explicit return type: the library tsconfig compiles this helper too and cannot name the inferred testing-library type (TS2742).
export const renderWardView = (
  url = BEDS,
  extra?: ReactNode,
): RenderResult & { location: { current: string }; client: QueryClient } => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const location = { current: url };
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          {[
            INPATIENT_ROUTES.beds,
            INPATIENT_ROUTES.bedById,
            INPATIENT_ROUTES.bedByPatient,
          ].map((path) => (
            <Route key={path} path={toAppPath(path)} element={<WardView />} />
          ))}
        </Routes>
        {extra}
        <LocationProbe
          onLocation={(path) => {
            location.current = path;
          }}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...view, location, client };
};

/** A failed request as the shared API client rethrows it: an error whose `cause` is the Axios error. */
export const failedRequest = (status?: number): Error => {
  const axiosError = Object.assign(new Error('Request failed'), {
    isAxiosError: true,
    response: status === undefined ? undefined : { status, data: undefined },
  });
  return Object.assign(new Error('Request failed'), { cause: axiosError });
};
