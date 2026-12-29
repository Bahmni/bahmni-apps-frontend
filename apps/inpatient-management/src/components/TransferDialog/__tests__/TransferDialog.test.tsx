import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { TransferDialog } from '../TransferDialog';

const from = {
  bedId: 6,
  bedNumber: 'G2',
  wardUuid: 'w1',
  wardName: 'General Ward',
  roomName: 'General Ward Room-1',
};

const to = {
  bedId: 8,
  bedNumber: 'G4',
  wardUuid: 'w1',
  wardName: 'General Ward',
  roomName: 'General Ward Room-1',
};

const renderDialog = (
  overrides: Partial<ComponentProps<typeof TransferDialog>> = {},
) => {
  const props: ComponentProps<typeof TransferDialog> = {
    open: true,
    from,
    to,
    patientName: 'ZZ SpikeOne',
    conceptName: 'Adt Notes',
    noteState: 'ready',
    noteText: '',
    isPending: false,
    onNoteChange: jest.fn(),
    onSubmit: jest.fn(),
    onCancel: jest.fn(),
    ...overrides,
  };
  render(<TransferDialog {...props} />);
  return props;
};

describe('TransferDialog', () => {
  it('BM-XFER-04: shows the patient, the three-line From and To blocks and the configured notes label', async () => {
    const { onNoteChange } = renderDialog();

    expect(screen.getByText('Patient Movement')).toBeInTheDocument();
    expect(screen.getByText('ZZ SpikeOne')).toBeInTheDocument();
    const fromBlock = screen.getByRole('heading', {
      name: 'Movement From',
    }).parentElement as HTMLElement;
    const toBlock = screen.getByRole('heading', {
      name: 'Movement To',
    }).parentElement as HTMLElement;
    expect(within(fromBlock).getByText('General Ward')).toBeInTheDocument();
    expect(
      within(fromBlock).getByText('General Ward Room-1'),
    ).toBeInTheDocument();
    expect(within(fromBlock).getByText('G2')).toBeInTheDocument();
    expect(within(fromBlock).queryByText('G4')).toBeNull();
    expect(within(toBlock).getByText('General Ward')).toBeInTheDocument();
    expect(
      within(toBlock).getByText('General Ward Room-1'),
    ).toBeInTheDocument();
    expect(within(toBlock).getByText('G4')).toBeInTheDocument();
    expect(within(toBlock).queryByText('G2')).toBeNull();
    expect(screen.getByRole('button', { name: 'Close' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Move' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();

    await userEvent.type(
      screen.getByRole('textbox', { name: 'Adt Notes' }),
      'a',
    );
    expect(onNoteChange).toHaveBeenCalledWith('a');
  });

  it('BM-XFER-04: the notes-unavailable state replaces the textarea and the move still works', async () => {
    const { onSubmit } = renderDialog({ noteState: 'unavailable' });

    expect(screen.getByText('ADT notes are unavailable.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Move' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('BM-XFER-16: while pending the notes are disabled and Escape and the close control do nothing', async () => {
    const { onCancel } = renderDialog({ isPending: true });

    expect(screen.getByRole('textbox', { name: 'Adt Notes' })).toBeDisabled();
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(onCancel).not.toHaveBeenCalled();
  });
});
