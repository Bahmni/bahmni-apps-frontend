import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  addQueueTexts,
  queueTileRow,
} from '../../queueLookup/__tests__/__mocks__/queueMocks';
import { queueTileId } from '../../queueLookup/constants';
import type { QueueTileRow } from '../../queueLookup/models';
import { QueueTile } from '../QueueTile';

const row = (overrides: Partial<QueueTileRow> = {}): QueueTileRow =>
  queueTileRow('P1', {
    name: 'ZZ SpikeOne',
    identifier: 'ABC200002',
    extraIdentifier: 'EXTRA-9',
    ...overrides,
  });

const renderTile = (
  view: QueueTileRow,
  { showExtraId = false, onOpen = jest.fn() } = {},
) => {
  render(<QueueTile row={view} showExtraId={showExtraId} onOpen={onOpen} />);
  return { onOpen };
};

beforeAll(addQueueTexts);

describe('QueueTile', () => {
  it('an admitted row shows name, identifier and a bed icon named Admitted, announced as one button', () => {
    renderTile(row({ hasBeenAdmitted: true }));

    expect(
      screen.getByRole('button', { name: 'ZZ SpikeOne, ABC200002, Admitted' }),
    ).toHaveAttribute('id', queueTileId('P1'));
    expect(screen.getByRole('img', { name: 'Admitted' })).toBeInTheDocument();
  });

  it('a row that is not admitted shows no icon', () => {
    renderTile(row({ hasBeenAdmitted: false }));

    expect(
      screen.getByRole('button', { name: 'ZZ SpikeOne, ABC200002' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'Admitted' })).toBeNull();
  });

  it('shows the extra identifier instead of the identifier when asked to', () => {
    renderTile(row(), { showExtraId: true });

    expect(
      screen.getByRole('button', { name: 'ZZ SpikeOne, EXTRA-9' }),
    ).toBeInTheDocument();
  });

  it('an empty name shows and announces the identifier, with no empty label', () => {
    renderTile(row({ name: '', identifier: 'ABC200003' }));

    const tile = screen.getByRole('button', { name: 'ABC200003' });
    expect(tile).toHaveTextContent(/^ABC200003$/);
  });

  it('a row without a uuid is aria-disabled and a click does not open it', async () => {
    const { onOpen } = renderTile(row({ uuid: '' }));
    const tile = screen.getByRole('button', { name: /ZZ SpikeOne/ });
    expect(tile).toHaveAttribute('aria-disabled', 'true');

    await userEvent.click(tile);

    expect(onOpen).not.toHaveBeenCalled();
  });

  it('a click activates the row once, with the row as argument', async () => {
    const view = row();
    const { onOpen } = renderTile(view);

    await userEvent.click(screen.getByRole('button', { name: /ZZ SpikeOne/ }));

    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledWith(view);
  });

  it('the photo loads lazily from the patient image URL and falls back to the user icon when it fails', () => {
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
