import { BED_LIST_ERROR_TEST_ID } from '../../constants/bed';
import type { useRoomListView } from '../../hooks/useRoomListView';
import { BedList } from '../BedList';
import { WardDataError } from '../WardDataError';

interface BedListPaneProps {
  list: ReturnType<typeof useRoomListView>;
  roomName: string;
}

/** The patient list of the room; a failed refetch keeps the earlier rows and shows the error beside them. */
export const BedListPane = ({ list, roomName }: BedListPaneProps) => (
  <>
    <BedList
      key={list.tableKey}
      status={list.status}
      headings={list.data?.headings ?? []}
      rows={list.data?.rows ?? []}
      roomName={roomName}
      error={list.query.error}
      onSortChange={list.setSort}
      onRetry={() => void list.query.refetch()}
    />
    {list.query.isError && list.data && (
      <WardDataError
        error={list.query.error}
        onRetry={() => void list.query.refetch()}
        testId={BED_LIST_ERROR_TEST_ID}
      />
    )}
  </>
);
