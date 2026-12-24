import { BedList } from '@bahmni/widgets';
import { BED_LIST_ERROR_TEST_ID } from '../../constants/bed';
import { mapInpatientError } from '../../domain/errors';
import { compareTableValues } from '../../domain/tableSort';
import type { useRoomListView } from '../../hooks/useRoomListView';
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
      failure={
        list.status === 'error' ? mapInpatientError(list.query.error) : null
      }
      compareValues={compareTableValues}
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
