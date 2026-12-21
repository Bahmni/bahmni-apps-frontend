import { OccupancyTile, ToggleButtonGroup } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import { ROOM_SELECTOR_ID, roomButtonTestId } from '../../constants/ward';
import type { Room } from '../../types/ward';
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
    <ToggleButtonGroup
      id={ROOM_SELECTOR_ID}
      ariaLabel={t('INPATIENT_WARD_ROOMS_ARIA')}
      layout="scroll"
      className={styles.rooms}
      itemClassName={styles.room}
      testId="room-selector-test-id"
      selectedId={selectedRoomName}
      onSelect={onSelect}
      items={rooms.map((room) => ({
        id: room.name,
        testId: roomButtonTestId(room.name),
        ariaLabel: t('INPATIENT_WARD_ROOM_ARIA_LABEL', {
          room: room.name,
          count: room.totalBeds,
          available: room.availableBeds,
          occupied: room.occupiedBeds,
        }),
        label: (
          <OccupancyTile
            title={room.name}
            subtitle={t('INPATIENT_WARD_BED_COUNT', { count: room.totalBeds })}
            stats={[
              { value: room.availableBeds, label: t('AVAILABLE_KEY') },
              { value: room.occupiedBeds, label: t('OCCUPIED_KEY') },
            ]}
            meter={
              room.totalBeds > 0
                ? {
                    value: room.occupiedBeds,
                    max: room.totalBeds,
                    label: room.name,
                  }
                : undefined
            }
          />
        ),
      }))}
    />
  );
};
