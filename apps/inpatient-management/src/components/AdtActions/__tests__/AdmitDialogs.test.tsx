import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { AdmitDialogs } from '../AdmitDialogs';

type Flow = ComponentProps<typeof AdmitDialogs>['flow'];

const bed = {
  bedId: 8,
  bedNumber: 'G4',
  wardUuid: 'w1',
  wardName: 'General Ward',
  roomName: 'General Ward Room-1',
};

/** The part of `useAdmitFlow` the dialogs read; each test overrides only what it is about. */
const makeFlow = (state: unknown): Flow =>
  ({
    state,
    visitType: 'OPD',
    defaultVisitType: 'IPD',
    patientName: 'ZZ SpikeOne',
    patientIdentifier: 'ABC200002',
    conceptName: 'Adt Notes',
    noteState: 'ready',
    noteText: '',
    readmissionNote: null,
    isPending: false,
    setNoteText: jest.fn(),
    onAnswer: jest.fn(),
    onConfirm: jest.fn(),
    onCancel: jest.fn(),
  }) as unknown as Flow;

describe('AdmitDialogs', () => {
  it('BM-ADMIT-13: while the flow is idle neither dialog is mounted', () => {
    const { container } = render(
      <AdmitDialogs flow={makeFlow({ step: 'idle' })} />,
    );

    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('BM-ADMIT-13: the visit-change step shows the Visit change dialog; Yes converts, Continue keeps the visit, Close cancels', async () => {
    const flow = makeFlow({ step: 'visit-change', bed });
    render(<AdmitDialogs flow={flow} />);

    expect(screen.getByRole('dialog', { name: 'Visit change' })).toBeVisible();
    expect(
      screen.queryByRole('dialog', { name: 'Admit Summary' }),
    ).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Yes' }));
    expect(flow.onAnswer).toHaveBeenLastCalledWith('convert');

    await userEvent.click(
      screen.getByRole('button', { name: 'Continue with current Visit' }),
    );
    expect(flow.onAnswer).toHaveBeenLastCalledWith('plain');

    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(flow.onCancel).toHaveBeenCalledTimes(1);
  });

  it('the summary step shows the Admit Summary of the patient and bed; Admit confirms that step, Cancel cancels', async () => {
    const state = {
      step: 'summary',
      bed,
      branch: 'plain',
      infoToastAfterConvert: false,
    };
    const flow = makeFlow(state);
    render(<AdmitDialogs flow={flow} />);

    const dialog = screen.getByRole('dialog', { name: 'Admit Summary' });
    expect(dialog).toHaveTextContent('ZZ SpikeOne');
    expect(dialog).toHaveTextContent('ABC200002');
    expect(dialog).toHaveTextContent('G4');
    expect(
      screen.queryByRole('dialog', { name: 'Visit change' }),
    ).not.toBeInTheDocument();

    await userEvent.type(
      screen.getByRole('textbox', { name: 'Adt Notes' }),
      'n',
    );
    expect(flow.setNoteText).toHaveBeenCalledWith('n');

    await userEvent.click(screen.getByRole('button', { name: 'Admit' }));
    expect(flow.onConfirm).toHaveBeenCalledWith(state);

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(flow.onCancel).toHaveBeenCalledTimes(1);
  });
});
