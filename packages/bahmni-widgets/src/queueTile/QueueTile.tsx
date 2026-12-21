import { Icon, User } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import { useState } from 'react';
import {
  PATIENT_IMAGE_URL,
  queueTileAdmittedIconId,
  queueTileId,
  queueTileTestId,
} from '../queueLookup/constants';
import type { QueueTileRow } from '../queueLookup/models';
import styles from './styles/QueueTile.module.scss';
import { getQueueTileTitle } from './utils';

export interface QueueTileProps<Row extends QueueTileRow = QueueTileRow> {
  row: Row;
  /** Show `extraIdentifier` instead of `identifier` (config `preferExtraIdInSearchResults`). */
  showExtraId: boolean;
  onOpen: (row: Row) => void;
}

/** The patient photo, lazy per rendered tile; the user icon replaces it when the image fails to load. */
const TilePhoto = ({ uuid }: { uuid: string }) => {
  const [failed, setFailed] = useState(false);

  if (failed || !uuid) {
    return (
      <span className={styles.fallback} aria-hidden="true">
        <User size={24} />
      </span>
    );
  }
  return (
    <img
      className={styles.photo}
      src={`${PATIENT_IMAGE_URL}?patientUuid=${encodeURIComponent(uuid)}`}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
};

/**
 * One patient of a queue or search result: photo, name (the identifier when the name is empty), identifier and a bed
 * icon when admitted. A real button named "<name>, <identifier>[, Admitted]"; a row without a uuid is
 * `aria-disabled` and never activates (FR-QUEUE-027).
 */
export const QueueTile = <Row extends QueueTileRow>({
  row,
  showExtraId,
  onOpen,
}: QueueTileProps<Row>) => {
  const { t } = useTranslation();
  const title = getQueueTileTitle(row);
  const identifier = showExtraId ? row.extraIdentifier : row.identifier;
  const showIdentifier = row.name !== '';
  const admittedLabel = t('INPATIENT_QUEUE_ROW_ADMITTED_ICON_LABEL');
  const isOpenable = row.uuid !== '';
  // A row without a uuid has no stable id (several can share a list).
  const tileId = isOpenable ? queueTileId(row.uuid) : undefined;
  const tileTestId = isOpenable ? queueTileTestId(row.uuid) : undefined;
  const accessibleName = [
    title,
    showIdentifier ? identifier : null,
    row.hasBeenAdmitted ? admittedLabel : null,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <button
      type="button"
      id={tileId}
      data-testid={tileTestId}
      className={`${styles.tile} ${isOpenable ? '' : styles.disabled}`}
      aria-label={accessibleName}
      aria-disabled={isOpenable ? undefined : true}
      onClick={() => {
        if (isOpenable) onOpen(row);
      }}
    >
      <TilePhoto uuid={row.uuid} />
      <span className={styles.text}>
        <span className={styles.name}>{title}</span>
        {showIdentifier && (
          <span className={styles.identifier}>{identifier}</span>
        )}
      </span>
      {row.hasBeenAdmitted && (
        <span className={styles.admitted}>
          <Icon
            name="fa-bed"
            ariaLabel={admittedLabel}
            id={queueTileAdmittedIconId(row.uuid)}
          />
        </span>
      )}
    </button>
  );
};
