import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { BedViewMode } from '../../../providers/bedViewMode';
import type { Room } from '../../../services/ward';
import {
  BedToolbar,
  type BedPrintContext,
  type BedToolbarSlots,
} from '../BedToolbar';

interface ToolbarProps {
  view?: BedViewMode;
  listAvailable?: boolean;
  onToggleView?: jest.Mock;
}

const renderToolbar = ({
  view = 'grid',
  listAvailable = true,
  onToggleView = jest.fn(),
}: ToolbarProps = {}) => {
  render(
    <BedToolbar
      colorForTags={[]}
      showCurrent={false}
      view={view}
      listAvailable={listAvailable}
      onToggleView={onToggleView}
    />,
  );
  return onToggleView;
};

describe('BedToolbar', () => {
  it('DEF-BED-10, BM-BED-29: without a configured list the toggle to list is disabled and says why; it stays usable to leave the list', async () => {
    const onToggleView = renderToolbar({ listAvailable: false });
    const disabled = screen.getByRole('button', {
      name: 'The list view is not configured.',
    });

    expect(disabled).toBeDisabled();
    await userEvent.click(disabled);
    expect(onToggleView).not.toHaveBeenCalled();
  });

  it('DEF-BED-10: in list view the toggle back to grid is enabled even without a configured list', () => {
    renderToolbar({ view: 'list', listAvailable: false });
    expect(
      screen.getByRole('button', { name: 'Switch to grid view' }),
    ).toBeEnabled();
  });

  describe('print slot', () => {
    const room: Room = {
      name: 'Room-1',
      totalBeds: 1,
      availableBeds: 0,
      occupiedBeds: 1,
      beds: [],
    };
    const context = (rows: BedPrintContext['rows']): BedPrintContext => ({
      room,
      wardName: 'General Ward',
      headings: ['Bed'],
      rows,
    });
    // What spec 009 supplies: a node that owns its button, accessible name and disabled state.
    const printAction: BedToolbarSlots['printAction'] = (ctx) => (
      <button type="button" disabled={ctx.rows.length === 0}>
        Print list ({ctx.wardName}, {ctx.room.name}, {ctx.rows.length})
      </button>
    );
    const renderPrint = (props: {
      view?: BedViewMode;
      printEnabled?: boolean;
      printContext?: BedPrintContext | null;
      printAction?: BedToolbarSlots['printAction'];
    }) =>
      render(
        <BedToolbar
          colorForTags={[]}
          showCurrent={false}
          view={props.view ?? 'list'}
          listAvailable
          onToggleView={jest.fn()}
          printEnabled={props.printEnabled ?? true}
          printContext={
            'printContext' in props
              ? props.printContext
              : context([{ Bed: 'G1' }])
          }
          printAction={'printAction' in props ? props.printAction : printAction}
        />,
      );

    it('BM-BED-39: the node of the print slot is rendered in list view with the displayed list context', () => {
      renderPrint({});
      expect(
        screen.getByRole('button', {
          name: 'Print list (General Ward, Room-1, 1)',
        }),
      ).toBeEnabled();
    });

    it('BM-BED-39: nothing is rendered in grid view, without a print action or without a loaded list', () => {
      const cases = [
        { view: 'grid' as const },
        { printAction: undefined },
        { printContext: null },
      ];
      cases.forEach((props) => {
        const { unmount } = renderPrint(props);
        expect(screen.queryByRole('button', { name: /Print list/ })).toBeNull();
        unmount();
      });
    });
  });
});
