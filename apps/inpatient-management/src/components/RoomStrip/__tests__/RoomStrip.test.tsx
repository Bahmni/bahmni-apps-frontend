import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Room } from '../../../types/ward';
import { RoomStrip } from '../RoomStrip';

const room = (name: string, total: number, occupied: number): Room => ({
  name,
  totalBeds: total,
  availableBeds: total - occupied,
  occupiedBeds: occupied,
  beds: [],
});

const ROOMS = [
  room('Room-1', 5, 2),
  room('Peds 1', 1, 0),
  room('Room-3', 0, 0),
];

const renderStrip = (selectedRoomName: string | null = 'Room-1') => {
  const onSelect = jest.fn();
  render(
    <RoomStrip
      rooms={ROOMS}
      selectedRoomName={selectedRoomName}
      onSelect={onSelect}
    />,
  );
  return onSelect;
};

describe('RoomStrip', () => {
  it('BM-WARD-05: one button per room in the order given, named with its bed counts', () => {
    renderStrip();

    const group = screen.getByRole('group', { name: 'Rooms' });
    expect(group).toBe(screen.getByTestId('room-selector-test-id'));
    expect(
      screen
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label')),
    ).toEqual([
      'Room-1, 5 beds, 3 available, 2 occupied',
      'Peds 1, 1 bed, 1 available, 0 occupied',
      'Room-3, 0 beds, 0 available, 0 occupied',
    ]);
  });

  it('BM-WARD-09: the selected room is the pressed one', () => {
    renderStrip('Peds 1');

    expect(screen.getByRole('button', { name: /^Peds 1/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: /^Room-1/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('BM-WARD-14: shows no pressed room when no room is selected (or the selected room is not in the ward)', () => {
    renderStrip(null);

    screen
      .getAllByRole('button')
      .forEach((button) =>
        expect(button).toHaveAttribute('aria-pressed', 'false'),
      );
  });

  it('BM-WARD-09: clicking a room reports its name', async () => {
    const onSelect = renderStrip();

    await userEvent.click(screen.getByRole('button', { name: /^Peds 1/ }));

    expect(onSelect).toHaveBeenCalledWith('Peds 1');
  });

  it('gives each room button a stable test id made of its name', () => {
    renderStrip();

    expect(screen.getByTestId('room-button-room-1-test-id')).toBeVisible();
    expect(screen.getByTestId('room-button-peds-1-test-id')).toBeVisible();
  });
});
