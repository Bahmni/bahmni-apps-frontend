import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { queueTileId } from '../../../constants/queue';
import type { QueueRowView } from '../../../domain/mapQueueRow';
import { QueueTile } from '../QueueTile';

const row = (overrides: Partial<QueueRowView> = {}): QueueRowView => ({
  uuid: 'P1',
  name: 'ZZ SpikeOne',
  identifier: 'ABC200002',
  extraIdentifier: 'EXTRA-9',
  activeVisitUuid: 'V1',
  hasBeenAdmitted: false,
  display: 'ABC200002 - ZZ SpikeOne',
  ...overrides,
});

const renderTile = (
  view: QueueRowView,
  { showExtraId = false, onOpen = jest.fn() } = {},
) => {
  render(<QueueTile row={view} showExtraId={showExtraId} onOpen={onOpen} />);
  return { onOpen };
};

describe('QueueTile', () => {
  it('BM-QUEUE-23: an admitted row shows name, identifier and a bed icon named Admitted, announced as one button', () => {
    renderTile(row({ hasBeenAdmitted: true }));

    expect(
      screen.getByRole('button', { name: 'ZZ SpikeOne, ABC200002, Admitted' }),
    ).toHaveAttribute('id', queueTileId('P1'));
    expect(screen.getByRole('img', { name: 'Admitted' })).toBeInTheDocument();
  });

  it('BM-QUEUE-23, BM-QUEUE-52: a row that is not admitted shows no icon', () => {
    renderTile(row({ hasBeenAdmitted: false }));

    expect(
      screen.getByRole('button', { name: 'ZZ SpikeOne, ABC200002' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'Admitted' })).toBeNull();
  });

  it('DEF-QUEUE-21, BM-QUEUE-51: an empty name shows and announces the identifier, with no empty label', () => {
    renderTile(row({ name: '', identifier: 'ABC200003' }));

    const tile = screen.getByRole('button', { name: 'ABC200003' });
    expect(tile).toHaveTextContent(/^ABC200003$/);
  });

  it('BM-QUEUE-35: a row without a uuid is aria-disabled and a click does not open it', async () => {
    const { onOpen } = renderTile(row({ uuid: '' }));
    const tile = screen.getByRole('button', { name: /ZZ SpikeOne/ });
    expect(tile).toHaveAttribute('aria-disabled', 'true');

    await userEvent.click(tile);

    expect(onOpen).not.toHaveBeenCalled();
  });

  it('FR-QUEUE-026: a click activates the row once, with the row as argument', async () => {
    const view = row();
    const { onOpen } = renderTile(view);

    await userEvent.click(screen.getByRole('button', { name: /ZZ SpikeOne/ }));

    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledWith(view);
  });

  it('FR-QUEUE-035 (photo fallback, element table of spec 5.5): the photo loads lazily from the patient image URL and falls back to the user icon when it fails', () => {
    const { container } = render(
      <QueueTile
        row={row({ uuid: 'P 1' })}
        showExtraId={false}
        onOpen={jest.fn()}
      />,
    );
    const photo = container.querySelector('img');

    expect(photo).toHaveAttribute('loading', 'lazy');
    expect(photo).toHaveAttribute('alt', '');
    expect(photo).toHaveAttribute(
      'src',
      '/openmrs/ws/rest/v1/patientImage?patientUuid=P%201',
    );

    fireEvent.error(photo as HTMLImageElement);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('svg')).toBeInTheDocument();
  });
});
