import { BedGrid, BedToolbar, type BedToolbarSlots } from '@bahmni/widgets';
import { useMemo } from 'react';
import { BED_ANNOUNCEMENT_TEST_ID } from '../../constants/bed';
import { buildBedGrid } from '../../domain/bedGrid';
import { useBedCellViewResolver } from '../../hooks/useBedCellViewResolver';
import { useBedClick } from '../../hooks/useBedClick';
import { useBedLayoutContext } from '../../hooks/useBedLayoutContext';
import { useRoomListView } from '../../hooks/useRoomListView';
import { useBedViewMode } from '../../providers/bedViewMode';
import { useInpatientConfig } from '../../providers/inpatientConfig';
import { BedLegend } from '../BedLegend';
import { BedListPane } from './BedListPane';
import styles from './styles/BedLayout.module.scss';

/**
 * Right column below the Ward View: toolbar, the bed grid or the patient list of the displayed room, and the live
 * region that announces a patient switch caused by a bed click (FR-BED-037). The selection is derived from the URL.
 */
export const BedLayout = ({ printAction }: BedToolbarSlots) => {
  const { mode, displayed, currentBedId } = useBedLayoutContext();
  const { selectedBedId, announcement, onSelectBed } = useBedClick();
  const { inpatientConfig } = useInpatientConfig();
  const { view, toggle } = useBedViewMode();
  const {
    wardListSqlSearchHandler: handler,
    colorForTags = [],
    wardListPrintEnabled = false,
  } = inpatientConfig ?? {};
  const getBedView = useBedCellViewResolver(colorForTags);
  const list = useRoomListView({ displayed, view, handler });
  const room = displayed?.room;
  const grid = useMemo(() => (room ? buildBedGrid(room.beds) : null), [room]);

  return (
    <div className={styles.layout}>
      {room && (
        <BedToolbar
          legend={
            <BedLegend
              colorForTags={colorForTags}
              showCurrent={mode !== 'none'}
            />
          }
          view={view}
          listAvailable={!!handler}
          onToggleView={toggle}
          printEnabled={wardListPrintEnabled}
          printContext={list.printContext}
          printAction={printAction}
        />
      )}
      {room && view === 'list' && (
        <BedListPane list={list} roomName={room.name} />
      )}
      {room && view === 'grid' && grid && (
        <BedGrid
          grid={grid}
          roomName={room.name}
          selectedBedId={selectedBedId}
          currentBedId={currentBedId}
          getBedView={getBedView}
          onSelect={onSelectBed}
        />
      )}
      <div
        role="status"
        className="cds--visually-hidden"
        data-testid={BED_ANNOUNCEMENT_TEST_ID}
      >
        {announcement}
      </div>
    </div>
  );
};
