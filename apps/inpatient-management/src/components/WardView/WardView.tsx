import { SkeletonPlaceholder } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import { WARD_VIEW_ID } from '../../constants/ward';
import { findSelectedRoom } from '../../domain/wardRoomSelection';
import { useWardContextBed } from '../../hooks/useWardContextBed';
import { useWardDetail } from '../../hooks/useWardDetail';
import { useWardRoomSelection } from '../../hooks/useWardRoomSelection';
import { useWards } from '../../hooks/useWards';
import type { AdmissionLocationDetail } from '../../types/ward';
import { RoomStrip } from '../RoomStrip';
import { WardDataError } from '../WardDataError';
import { WardSelector, WardSelectorSkeleton } from '../WardSelector';
import { WardTotals } from '../WardTotals';
import styles from './styles/WardView.module.scss';

type WardDetailQuery = ReturnType<typeof useWardDetail>;

/** The one status line under the rooms: no rooms, pick a room, or the selected room is gone. */
const RoomMessage = ({
  detail,
  roomName,
}: {
  detail: AdmissionLocationDetail;
  roomName: string | null;
}) => {
  const { t } = useTranslation();
  if (detail.rooms.length === 0) {
    return (
      <output className={styles.message}>{t('INPATIENT_WARD_NO_ROOMS')}</output>
    );
  }
  if (roomName === null) {
    return (
      <output className={styles.message}>
        {t('INPATIENT_WARD_SELECT_ROOM_PROMPT')}
      </output>
    );
  }
  return findSelectedRoom(detail.rooms, roomName) === null ? (
    <output className={styles.message}>{t('INPATIENT_ROOM_NOT_FOUND')}</output>
  ) : null;
};

interface WardDetailAreaProps {
  query: WardDetailQuery;
  roomName: string | null;
  onSelectRoom: (name: string) => void;
}

/** Totals, rooms and their messages for the selected ward; earlier data stays on screen next to a failed refetch. */
const WardDetailArea = ({
  query,
  roomName,
  onSelectRoom,
}: WardDetailAreaProps) => {
  const { data: detail } = query;

  return (
    <>
      {query.isLoading && (
        <SkeletonPlaceholder
          className={styles.detailSkeleton}
          testId="ward-detail-skeleton-test-id"
        />
      )}
      {detail && (
        <div className={styles.summary}>
          <WardTotals detail={detail} />
          {detail.rooms.length > 0 && (
            <RoomStrip
              rooms={detail.rooms}
              selectedRoomName={roomName}
              onSelect={onSelectRoom}
            />
          )}
        </div>
      )}
      {query.isError && (
        <WardDataError
          error={query.error}
          onRetry={() => void query.refetch()}
          testId="ward-detail-error-test-id"
        />
      )}
      {detail && <RoomMessage detail={detail} roomName={roomName} />}
    </>
  );
};

interface WardMessageProps {
  wardCount: number;
  hasWardSelection: boolean;
  isKnownWard: boolean;
  isContextPending: boolean;
}

/** Status line of the ward area: no wards, pick a ward, or the selected ward is not in the list. */
const WardMessage = ({
  wardCount,
  hasWardSelection,
  isKnownWard,
  isContextPending,
}: WardMessageProps) => {
  const { t } = useTranslation();
  if (wardCount === 0) {
    return (
      <output className={styles.message}>{t('INPATIENT_WARD_NO_WARDS')}</output>
    );
  }
  if (!hasWardSelection) {
    return isContextPending ? null : (
      <output className={styles.message}>
        {t('INPATIENT_WARD_SELECT_PROMPT')}
      </output>
    );
  }
  return isKnownWard ? null : (
    <output className={styles.message}>{t('INPATIENT_WARD_NOT_FOUND')}</output>
  );
};

interface WardListAreaProps {
  query: ReturnType<typeof useWards>;
  wardUuid: string | null;
  isKnownWard: boolean;
  isContextPending: boolean;
  onSelect: (uuid: string) => void;
}

/** Ward buttons with their skeleton, error panel and status line. */
const WardListArea = ({
  query,
  wardUuid,
  isKnownWard,
  isContextPending,
  onSelect,
}: WardListAreaProps) => {
  const wards = query.data;

  return (
    <>
      {query.isPending && <WardSelectorSkeleton />}
      {wards && wards.length > 0 && (
        <WardSelector
          wards={wards}
          selectedWardUuid={wardUuid}
          onSelect={onSelect}
        />
      )}
      {query.isError && (
        <WardDataError
          error={query.error}
          onRetry={() => void query.refetch()}
          testId="ward-list-error-test-id"
        />
      )}
      {wards && (
        <WardMessage
          wardCount={wards.length}
          hasWardSelection={wardUuid !== null}
          isKnownWard={isKnownWard}
          isContextPending={isContextPending}
        />
      )}
    </>
  );
};

/** The "Ward View" region: ward buttons, totals and rooms of the selected ward (spec 003). */
export const WardView = () => {
  const { t } = useTranslation();
  const { contextBed, isContextPending } = useWardContextBed();
  const { wardUuid, roomName, selectWard, selectRoom } =
    useWardRoomSelection(contextBed);
  const wardsQuery = useWards();
  const isKnownWard =
    wardUuid !== null &&
    wardsQuery.data?.some((ward) => ward.uuid === wardUuid) === true;
  const detailQuery = useWardDetail(isKnownWard ? wardUuid : undefined);
  const isWaitingForContext = wardUuid === null && isContextPending;
  const isBusy =
    wardsQuery.isPending ||
    isWaitingForContext ||
    (isKnownWard && detailQuery.isLoading);

  return (
    <section
      id={WARD_VIEW_ID}
      data-testid="ward-view-test-id"
      className={styles.region}
      aria-busy={isBusy}
    >
      <h2 className={styles.heading}>{t('ADMISSION_MASTER')}</h2>
      <WardListArea
        query={wardsQuery}
        wardUuid={wardUuid}
        isKnownWard={isKnownWard}
        isContextPending={isContextPending}
        onSelect={selectWard}
      />
      {isWaitingForContext && (
        <SkeletonPlaceholder
          className={styles.detailSkeleton}
          testId="ward-detail-skeleton-test-id"
        />
      )}
      {isKnownWard && (
        <WardDetailArea
          query={detailQuery}
          roomName={roomName}
          onSelectRoom={selectRoom}
        />
      )}
    </section>
  );
};
