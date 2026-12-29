import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { AdmitSummaryDialog } from '../AdmitSummaryDialog';

const bed = {
  bedId: 8,
  bedNumber: 'G4',
  wardUuid: 'w1',
  wardName: 'General Ward',
  roomName: 'General Ward Room-1',
};

const renderDialog = (
  overrides: Partial<ComponentProps<typeof AdmitSummaryDialog>> = {},
) => {
  const props: ComponentProps<typeof AdmitSummaryDialog> = {
    open: true,
    bed,
    patientName: 'ZZ SpikeOne',
    patientId: 'ABC200002',
    conceptName: 'Adt Notes',
    noteState: 'ready',
    noteText: '',
    readmissionNote: null,
    isPending: false,
    onNoteChange: jest.fn(),
    onSubmit: jest.fn(),
    onCancel: jest.fn(),
    ...overrides,
  };
  render(<AdmitSummaryDialog {...props} />);
  return props;
};

describe('AdmitSummaryDialog', () => {
  it('FR-ADMIT-031: typing reports the text to the owner; Cancel, the X and Escape all cancel', async () => {
    const { onNoteChange, onCancel } = renderDialog();

    await userEvent.type(
      screen.getByRole('textbox', { name: 'Adt Notes' }),
      'a',
    );
    expect(onNoteChange).toHaveBeenCalledWith('a');

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    await userEvent.keyboard('{Escape}');
    expect(onCancel).toHaveBeenCalledTimes(3);
  });
});
