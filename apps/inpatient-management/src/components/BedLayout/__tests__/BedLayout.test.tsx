import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { emptyCell, layoutItem } from '../../../domain/__tests__/factories';
import { useBedClick } from '../../../hooks/useBedClick';
import { useBedLayoutContext } from '../../../hooks/useBedLayoutContext';
import { useRoomListView } from '../../../hooks/useRoomListView';
import { useBedViewMode } from '../../../providers/bedViewMode';
import { useInpatientConfig } from '../../../providers/inpatientConfig';
import type { BedLayoutItem } from '../../../types/ward';
import { BedLayout } from '../BedLayout';

jest.mock('../../../hooks/useBedLayoutContext', () => ({
  useBedLayoutContext: jest.fn(),
}));
jest.mock('../../../hooks/useBedClick', () => ({ useBedClick: jest.fn() }));
jest.mock('../../../hooks/useRoomListView', () => ({
  useRoomListView: jest.fn(),
}));
jest.mock('../../../providers/bedViewMode', () => ({
  useBedViewMode: jest.fn(),
}));
jest.mock('../../../providers/inpatientConfig', () => ({
  useInpatientConfig: jest.fn(),
}));

const mockLayoutContext = useBedLayoutContext as jest.Mock;
const mockBedClick = useBedClick as jest.Mock;
const mockRoomList = useRoomListView as jest.Mock;
const mockViewMode = useBedViewMode as jest.Mock;
const mockConfig = useInpatientConfig as jest.Mock;

const room = (beds: BedLayoutItem[]) => ({
  name: 'Room-1',
  totalBeds: beds.filter((bed) => bed.bedId !== null).length,
  availableBeds: 0,
  occupiedBeds: 0,
  beds,
});

const displayed = (beds: BedLayoutItem[]) => ({
  wardUuid: 'W1',
  wardName: 'General Ward',
  room: room(beds),
});

const TWO_BEDS = [
  layoutItem({ bedId: 1, bedNumber: 'B1', columnNumber: 1 }),
  layoutItem({ bedId: 2, bedNumber: 'B2', columnNumber: 2 }),
];

const onSelectBed = jest.fn();
const toggle = jest.fn();

const arrange = ({
  shown = displayed(TWO_BEDS),
  view = 'grid',
  config = { wardListSqlSearchHandler: 'handler', colorForTags: [] },
  announcement = '',
  list = {},
}: {
  shown?: ReturnType<typeof displayed> | null;
  view?: 'grid' | 'list';
  config?: Record<string, unknown> | null;
  announcement?: string;
  list?: Record<string, unknown>;
} = {}) => {
  mockLayoutContext.mockReturnValue({
    displayed: shown,
    currentBedId: null,
    patientUuid: null,
  });
  mockBedClick.mockReturnValue({
    selectedBedId: null,
    announcement,
    onSelectBed,
  });
  mockViewMode.mockReturnValue({ view, toggle, setView: jest.fn() });
  mockConfig.mockReturnValue({ inpatientConfig: config });
  mockRoomList.mockReturnValue({
    status: 'success',
    data: {
      headings: ['Bed', 'Name'],
      rows: [{ Bed: 'B1', Name: 'Jane Doe' }],
    },
    tableKey: 'W1:Room-1',
    setSort: jest.fn(),
    printContext: null,
    query: { isError: false, error: null, refetch: jest.fn() },
    ...list,
  });
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe('BedLayout', () => {
  it('without a displayed room it renders only the empty live region: no toolbar, legend, grid or list', () => {
    arrange({ shown: null });

    render(<BedLayout />);

    expect(
      screen.queryByRole('list', { name: 'Legend' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('bed-view-toggle-test-id'),
    ).not.toBeInTheDocument();
    expect(screen.queryByTestId('bed-grid-test-id')).not.toBeInTheDocument();
    expect(screen.queryByTestId('bed-list-test-id')).not.toBeInTheDocument();
    expect(
      screen.getByTestId('bed-announcement-test-id'),
    ).toBeEmptyDOMElement();
  });

  it('BM-BED-01: in the grid view it shows the legend, the toggle and one button per bed of the room, in order', () => {
    arrange();

    render(<BedLayout />);

    expect(screen.getByRole('list', { name: 'Legend' })).toBeVisible();
    expect(
      screen.getByRole('toolbar', { name: 'Beds in Room-1' }),
    ).toBeVisible();
    const beds = screen.getAllByRole('button', { name: /^Bed B/ });
    expect(beds.map((bed) => bed.getAttribute('aria-label'))).toEqual([
      expect.stringContaining('Bed B1'),
      expect.stringContaining('Bed B2'),
    ]);
    expect(screen.queryByTestId('bed-list-test-id')).not.toBeInTheDocument();
  });

  it('clicking a bed hands that bed to the click handler (the route logic itself is `useBedClick`, tested apart)', async () => {
    arrange();
    render(<BedLayout />);

    await userEvent.click(screen.getByRole('button', { name: /^Bed B2/ }));

    expect(onSelectBed).toHaveBeenCalledTimes(1);
    expect(onSelectBed).toHaveBeenCalledWith(
      expect.objectContaining({ bedId: 2, bedNumber: 'B2' }),
    );
  });

  it('BM-BED-05: a room with zero beds shows "This room has no beds." and no bed button', () => {
    arrange({ shown: displayed([]) });

    render(<BedLayout />);

    expect(screen.getByText('This room has no beds.')).toBeVisible();
    expect(
      screen.queryByRole('button', { name: /^Bed / }),
    ).not.toBeInTheDocument();
  });

  it('BM-BED-05: a room whose cells are all empty (a mapping with no bed) is shown as an empty room too', () => {
    arrange({ shown: displayed([emptyCell(1, 1), emptyCell(1, 2)]) });

    render(<BedLayout />);

    expect(screen.getByText('This room has no beds.')).toBeVisible();
  });

  it('BM-BED-27: the toggle in the grid view offers the list and calls the toggle handler', async () => {
    arrange();
    render(<BedLayout />);

    const toggleButton = screen.getByTestId('bed-view-toggle-test-id');
    expect(toggleButton).toBeEnabled();
    await userEvent.click(toggleButton);

    expect(toggle).toHaveBeenCalledTimes(1);
  });

  it('BM-BED-29: without a configured list source the toggle is disabled and the grid stays', () => {
    arrange({ config: { colorForTags: [] } });

    render(<BedLayout />);

    expect(screen.getByTestId('bed-view-toggle-test-id')).toBeDisabled();
    expect(
      screen.getByRole('toolbar', { name: 'Beds in Room-1' }),
    ).toBeVisible();
  });

  it('BM-BED-30: in the list view it shows the room patient list and no grid', () => {
    arrange({ view: 'list' });

    render(<BedLayout />);

    expect(screen.getByText('Jane Doe')).toBeVisible();
    expect(screen.queryByTestId('bed-grid-test-id')).not.toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Legend' })).toBeVisible();
  });

  it('BM-BED-39: the print slot is rendered with the printed context only in the list view with printing enabled', () => {
    const printContext = {
      wardName: 'General Ward',
      headings: ['Bed'],
      rows: [],
    };
    const printAction = jest.fn(() => (
      <button type="button">Print list</button>
    ));
    arrange({
      view: 'list',
      config: {
        wardListSqlSearchHandler: 'handler',
        wardListPrintEnabled: true,
        colorForTags: [],
      },
      list: { printContext },
    });

    const { unmount } = render(<BedLayout printAction={printAction} />);

    expect(screen.getByRole('button', { name: 'Print list' })).toBeVisible();
    expect(printAction).toHaveBeenCalledWith(printContext);
    unmount();

    // Grid view, printing disabled, or no context yet: the slot is not called.
    printAction.mockClear();
    arrange({ view: 'grid', config: { wardListPrintEnabled: true } });
    render(<BedLayout printAction={printAction} />);
    expect(printAction).not.toHaveBeenCalled();
  });

  it('BM-BED-40: with printing disabled there is no print control even in the list view', () => {
    const printAction = jest.fn(() => (
      <button type="button">Print list</button>
    ));
    arrange({
      view: 'list',
      config: {
        wardListSqlSearchHandler: 'handler',
        wardListPrintEnabled: false,
        colorForTags: [],
      },
      list: { printContext: { wardName: 'W', headings: [], rows: [] } },
    });

    render(<BedLayout printAction={printAction} />);

    expect(printAction).not.toHaveBeenCalled();
    expect(
      screen.queryByRole('button', { name: 'Print list' }),
    ).not.toBeInTheDocument();
  });

  it('BM-BED-60: the live region speaks the announcement of a patient switch', () => {
    arrange({ announcement: 'Now showing patient Jane Doe' });

    render(<BedLayout />);

    expect(screen.getByRole('status')).toHaveTextContent(
      'Now showing patient Jane Doe',
    );
    expect(screen.getByRole('status')).toHaveClass('cds--visually-hidden');
  });

  it('works without a loaded configuration: grid, no tag legend items, toggle disabled', () => {
    arrange({ config: null });

    render(<BedLayout />);

    expect(
      screen.getByRole('toolbar', { name: 'Beds in Room-1' }),
    ).toBeVisible();
    expect(screen.getByTestId('bed-view-toggle-test-id')).toBeDisabled();
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
  });
});
