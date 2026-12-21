import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { DischargeDialog } from '../DischargeDialog';

const bed = {
  bedId: 7,
  bedNumber: 'G3',
  wardUuid: 'w1',
  wardName: 'General Ward',
  roomName: 'General Ward Room-1',
};

const renderDialog = (
  overrides: Partial<ComponentProps<typeof DischargeDialog>> = {},
) => {
  const props: ComponentProps<typeof DischargeDialog> = {
    open: true,
    bed,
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
  render(<DischargeDialog {...props} />);
  return props;
};

describe('DischargeDialog', () => {
  it('BM-DISCH-02: shows the patient and "Discharge From: ward, room, #bed" from the current bed, plus the notes', async () => {
    const { onNoteChange } = renderDialog();

    expect(screen.getByText('Discharge Summary')).toBeInTheDocument();
    expect(screen.getByText('ZZ SpikeOne')).toBeInTheDocument();
    expect(
      screen.getByText('General Ward, General Ward Room-1, #G3'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Discharge' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close' })).toBeVisible();

    await userEvent.type(
      screen.getByRole('textbox', { name: 'Adt Notes' }),
      'a',
    );
    expect(onNoteChange).toHaveBeenCalledWith('a');
  });

  it('BM-DISCH-14: Cancel, the X and Escape cancel before confirm', async () => {
    const { onCancel } = renderDialog();

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    await userEvent.keyboard('{Escape}');

    expect(onCancel).toHaveBeenCalledTimes(3);
  });

  it('BM-DISCH-23, DEF-DISCH-14: clicking the overlay does not close the dialog', async () => {
    const { onCancel } = renderDialog();

    const overlay = screen.getByRole('presentation', { hidden: true });

    await userEvent.click(overlay);

    expect(onCancel).not.toHaveBeenCalled();
  });

  it('BM-DISCH-23, DEF-DISCH-14: while pending Escape does nothing and the notes are disabled', async () => {
    const { onCancel } = renderDialog({ isPending: true });

    await userEvent.keyboard('{Escape}');

    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.getByRole('textbox', { name: 'Adt Notes' })).toBeDisabled();
  });
});
