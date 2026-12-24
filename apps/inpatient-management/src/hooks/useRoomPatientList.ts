import { getSqlSearchRows } from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';
import { OCCUPANCY_POLLING_OPTIONS } from '../constants/data';
import { inpatientKeys } from '../constants/queryKeys';
import { toRoomPatientList } from '../domain/mappers/wardListMapper';
import type { TableRow } from '../types/wardList';

/** The patient list of a room; nothing is fetched until both the configured SQL handler and the room are known. */
export const useRoomPatientList = (
  handler: string | undefined,
  roomName: string | undefined,
) =>
  useQuery({
    queryKey: inpatientKeys.roomList(roomName ?? ''),
    queryFn: async () =>
      toRoomPatientList(
        await getSqlSearchRows<TableRow>(handler as string, {
          location_name: roomName as string,
        }),
      ),
    enabled: !!handler && !!roomName,
    ...OCCUPANCY_POLLING_OPTIONS,
  });
