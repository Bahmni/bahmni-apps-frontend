import { Button, SortableDataTable } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import { useMemo } from 'react';
import { BED_LIST_ID, BED_LIST_TEST_ID } from '../../constants/bed';
import { mapInpatientError } from '../../domain/errors';
import {
  headingOfColumnKey,
  listColumnKey,
  listHeadingKey,
  toListRows,
  type ListSort,
} from '../../domain/roomList';
import { compareTableValues } from '../../domain/tableSort';
import type { TableRow } from '../../services/wardList/models';
import styles from './styles/BedList.module.scss';

interface BedListProps {
  status: 'loading' | 'error' | 'success' | 'unavailable';
  /** Column headings in the order of the first SQL row (never hard-coded, FR-BED-016). */
  headings: string[];
  /** Rows in the server order; the table sorts them itself. */
  rows: TableRow[];
  roomName: string;
  error: unknown;
  /** Reports the sort the user chose; `null` when the third click restores the server order. */
  onSortChange?: (sort: ListSort | null) => void;
  onRetry: () => void;
}

/** Orders two cells with empty values last in both directions (DEF-BED-09). */
const compareCells = (
  a: unknown,
  b: unknown,
  { sortDirection }: { sortDirection: 'ASC' | 'DESC' | 'NONE' },
) => compareTableValues(a, b, sortDirection === 'DESC' ? 'desc' : 'asc');

/** Read-only, sortable list of the admitted patients of the room with server-defined columns (FR-BED-015..018). */
export const BedList = ({
  status,
  headings,
  rows,
  roomName,
  error,
  onSortChange,
  onRetry,
}: BedListProps) => {
  const { t } = useTranslation();
  const tableHeaders = useMemo(
    () =>
      headings.map((heading) => ({
        key: listColumnKey(heading),
        header: t(listHeadingKey(heading), { defaultValue: heading }),
      })),
    [headings, t],
  );
  const tableRows = useMemo(() => toListRows(rows, headings), [rows, headings]);

  if (status === 'unavailable') {
    return (
      <p className={styles.message}>{t('INPATIENT_BED_LIST_UNAVAILABLE')}</p>
    );
  }
  const failure = status === 'error' ? mapInpatientError(error) : null;

  return (
    <div id={BED_LIST_ID} className={styles.list}>
      <SortableDataTable
        headers={tableHeaders}
        rows={tableRows}
        ariaLabel={t('INPATIENT_BED_LIST_ARIA', { room: roomName })}
        loading={status === 'loading'}
        errorStateMessage={failure ? t(failure.messageKey) : null}
        emptyStateMessage={t('INPATIENT_BED_LIST_EMPTY')}
        dataTestId={BED_LIST_TEST_ID}
        sortRow={compareCells}
        onSortChange={(key, direction) =>
          onSortChange?.(
            direction === 'NONE'
              ? null
              : { key: headingOfColumnKey(key), direction },
          )
        }
      />
      {failure?.retryable && (
        <Button kind="tertiary" onClick={onRetry}>
          {t('INPATIENT_DATA_RETRY')}
        </Button>
      )}
    </div>
  );
};
