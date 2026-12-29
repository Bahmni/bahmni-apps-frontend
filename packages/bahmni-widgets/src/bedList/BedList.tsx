import { Button, SortableDataTable } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import { useMemo } from 'react';
import { BED_LIST_ID, BED_LIST_TEST_ID } from '../bedLayout/constants';
import type { BedListRow, BedListSort } from '../bedLayout/models';
import styles from './styles/BedList.module.scss';
import {
  headingOfColumnKey,
  listColumnKey,
  listHeadingKey,
  toListRows,
} from './utils';

export type BedListStatus = 'loading' | 'error' | 'success' | 'unavailable';

/** A failed list request as the host app classified it: the message key to translate and whether a retry helps. */
export interface BedListFailure {
  messageKey: string;
  retryable: boolean;
}

export interface BedListProps {
  status: BedListStatus;
  /** Column headings in the order of the first SQL row (never hard-coded). */
  headings: string[];
  /** Rows in the server order; the table sorts them itself. */
  rows: BedListRow[];
  roomName: string;
  /** Shown when `status` is `error`. */
  failure?: BedListFailure | null;
  /** Orders two cell values; the host app owns the rule (for example empty values last in both directions). */
  compareValues: (a: unknown, b: unknown, direction: 'asc' | 'desc') => number;
  /** Reports the sort the user chose; `null` when the third click restores the server order. */
  onSortChange?: (sort: BedListSort | null) => void;
  onRetry: () => void;
}

/** Read-only, sortable list of the admitted patients of the room with server-defined columns. */
export const BedList = ({
  status,
  headings,
  rows,
  roomName,
  failure = null,
  compareValues,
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
  const shownFailure = status === 'error' ? failure : null;

  return (
    <div id={BED_LIST_ID} className={styles.list}>
      <SortableDataTable
        headers={tableHeaders}
        rows={tableRows}
        ariaLabel={t('INPATIENT_BED_LIST_ARIA', { room: roomName })}
        loading={status === 'loading'}
        errorStateMessage={shownFailure ? t(shownFailure.messageKey) : null}
        emptyStateMessage={t('INPATIENT_BED_LIST_EMPTY')}
        dataTestId={BED_LIST_TEST_ID}
        sortRow={(a, b, { sortDirection }) =>
          compareValues(a, b, sortDirection === 'DESC' ? 'desc' : 'asc')
        }
        onSortChange={(key, direction) =>
          onSortChange?.(
            direction === 'NONE'
              ? null
              : { key: headingOfColumnKey(key), direction },
          )
        }
      />
      {shownFailure?.retryable && (
        <Button kind="tertiary" onClick={onRetry}>
          {t('INPATIENT_DATA_RETRY')}
        </Button>
      )}
    </div>
  );
};
