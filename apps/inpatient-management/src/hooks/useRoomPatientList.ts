import { useQuery } from '@tanstack/react-query';
import { OCCUPANCY_POLLING_OPTIONS } from '../constants/data';
import { inpatientKeys } from '../services/queryKeys';
import { getRoomPatientList } from '../services/wardList';

/** The patient list of a room; nothing is fetched until both the configured SQL handler and the room are known. */
export const useRoomPatientList = (
  handler: string | undefined,
  roomName: string | undefined,
) =>
  useQuery({
    queryKey: inpatientKeys.roomList(roomName ?? ''),
    queryFn: () =>
      getRoomPatientList({
        handler: handler as string,
        roomName: roomName as string,
      }),
    enabled: !!handler && !!roomName,
    ...OCCUPANCY_POLLING_OPTIONS,
  });
