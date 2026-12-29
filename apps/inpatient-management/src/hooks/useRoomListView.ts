import type { BedListSort, BedPrintContext } from '@bahmni/widgets';
import { useState } from 'react';
import { getDisplayedRows } from '../domain/roomList';
import type { BedViewMode } from '../providers/bedViewMode';
import type { Room } from '../types/ward';
import { useRoomPatientList } from './useRoomPatientList';

type ListStatus = 'loading' | 'error' | 'success' | 'unavailable';

interface RoomListViewInput {
  displayed: { wardUuid: string; wardName: string; room: Room } | null;
  view: BedViewMode;
  handler: string | undefined;
}

/** Table state of the list view; earlier rows stay on screen while a refetch is pending or has failed. */
const listStatus = (
  handler: string | undefined,
  query: ReturnType<typeof useRoomPatientList>,
): ListStatus => {
  if (!handler) return 'unavailable';
  if (query.data) return 'success';
  if (query.isError) return 'error';
  return 'loading';
};

/**
 * The room patient list of the list view with the sort the user chose and what the print slot receives
 * (FR-BED-039). The table sorts itself and starts unsorted whenever it is mounted again (another room or ward, an
 * empty list in between, the list view reopened: the query is idle while the grid is shown, so there are no rows), so
 * the sort kept here is cleared in exactly those cases and the printed order always equals the displayed one.
 */
export const useRoomListView = ({
  displayed,
  view,
  handler,
}: RoomListViewInput) => {
  const isList = view === 'list';
  const query = useRoomPatientList(
    isList ? handler : undefined,
    isList ? displayed?.room.name : undefined,
  );
  const data = query.data;
  const scope = displayed ? `${displayed.wardUuid}:${displayed.room.name}` : '';
  const [sortState, setSortState] = useState<{
    scope: string;
    sort: BedListSort | null;
  }>({ scope, sort: null });
  const hasRows = (data?.rows.length ?? 0) > 0;
  if (!hasRows && sortState.sort !== null) {
    setSortState({ scope, sort: null });
  }
  const sort = hasRows && sortState.scope === scope ? sortState.sort : null;

  const printContext: BedPrintContext | null =
    displayed && data
      ? {
          room: displayed.room,
          wardName: displayed.wardName,
          headings: data.headings,
          rows: getDisplayedRows(data.rows, sort),
        }
      : null;

  return {
    query,
    data,
    status: listStatus(handler, query),
    /** Remount key of the table: a new room or ward gives an unsorted table. */
    tableKey: scope,
    setSort: (next: BedListSort | null) => setSortState({ scope, sort: next }),
    printContext,
  };
};
