import { Button, ProgressBar } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import { ROOM_SELECTOR_ID, roomButtonTestId } from '../../constants/ward';
import type { Room } from '../../services/ward';
import styles from './styles/RoomStrip.module.scss';

interface RoomStripProps {
  rooms: Room[];
  selectedRoomName: string | null;
  onSelect: (name: string) => void;
}

/** One toggle button per room of the ward, in the order given; counts are text and part of the accessible name. */
export const RoomStrip = ({
  rooms,
  selectedRoomName,
  onSelect,
}: RoomStripProps) => {
  const { t } = useTranslation();

  return (
    <div
      id={ROOM_SELECTOR_ID}
      role="group"
      aria-label={t('INPATIENT_WARD_ROOMS_ARIA')}
      className={styles.rooms}
      data-testid="room-selector-test-id"
    >
      {rooms.map((room) => {
        const isSelected = room.name === selectedRoomName;
        return (
          <Button
            key={room.name}
            kind={isSelected ? 'primary' : 'tertiary'}
            aria-pressed={isSelected}
            aria-label={t('INPATIENT_WARD_ROOM_ARIA_LABEL', {
              room: room.name,
              count: room.totalBeds,
              available: room.availableBeds,
              occupied: room.occupiedBeds,
            })}
            className={styles.room}
            testId={roomButtonTestId(room.name)}
            onClick={() => onSelect(room.name)}
          >
            <span className={styles.content}>
              <span className={styles.name}>{room.name}</span>
              <span>
                {t('INPATIENT_WARD_BED_COUNT', { count: room.totalBeds })}
              </span>
              <span>
                <span>{room.availableBeds}</span>{' '}
                <span>{t('AVAILABLE_KEY')}</span>
                {' · '}
                <span>{room.occupiedBeds}</span>{' '}
                <span>{t('OCCUPIED_KEY')}</span>
              </span>
              {room.totalBeds > 0 && (
                <span aria-hidden="true" className={styles.meter}>
                  <ProgressBar
                    label={room.name}
                    hideLabel
                    size="small"
                    value={room.occupiedBeds}
                    max={room.totalBeds}
                  />
                </span>
              )}
            </span>
          </Button>
        );
      })}
    </div>
  );
};
