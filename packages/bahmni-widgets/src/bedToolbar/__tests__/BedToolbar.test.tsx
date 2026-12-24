import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { addBedTexts } from '../../bedLayout/__tests__/__mocks__/bedLayoutMocks';
import type {
  BedLayoutRoom,
  BedPrintContext,
  BedViewMode,
} from '../../bedLayout/models';
import { BedToolbar, type BedToolbarSlots } from '../BedToolbar';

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
      legend={<div data-testid="legend-slot">legend</div>}
      view={view}
      listAvailable={listAvailable}
      onToggleView={onToggleView}
    />,
  );
  return onToggleView;
};

beforeAll(addBedTexts);

describe('BedToolbar', () => {
  it('renders the legend slot and names the toggle after the view it switches to', async () => {
    const onToggleView = renderToolbar();

    expect(screen.getByTestId('legend-slot')).toBeInTheDocument();
    const toggle = screen.getByRole('button', { name: 'Switch to list view' });
    expect(toggle).toHaveAttribute('data-testid', 'bed-view-toggle-test-id');
    await userEvent.click(toggle);
    expect(onToggleView).toHaveBeenCalledTimes(1);
  });

  it('without a configured list the toggle to list is disabled and says why', async () => {
    const onToggleView = renderToolbar({ listAvailable: false });
    const disabled = screen.getByRole('button', {
      name: 'The list view is not configured.',
    });

    expect(disabled).toBeDisabled();
    await userEvent.click(disabled);
    expect(onToggleView).not.toHaveBeenCalled();
  });

  it('in list view the toggle back to grid is enabled even without a configured list', () => {
    renderToolbar({ view: 'list', listAvailable: false });
    expect(
      screen.getByRole('button', { name: 'Switch to grid view' }),
    ).toBeEnabled();
  });

  describe('print slot', () => {
    const room: BedLayoutRoom = {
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
    // A node that owns its button, accessible name and disabled state.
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
          legend={null}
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

    it('the node of the print slot is rendered in list view with the displayed list context', () => {
      renderPrint({});
      expect(
        screen.getByRole('button', {
          name: 'Print list (General Ward, Room-1, 1)',
        }),
      ).toBeEnabled();
    });

    it('BM-PRINT-01, BM-PRINT-02, BM-PRINT-04, BM-PRINT-18: nothing is rendered in grid view, without printing enabled, without a print action or without a loaded list', () => {
      const cases = [
        { view: 'grid' as const },
        { printEnabled: false },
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
