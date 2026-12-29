import type { useAdmitFlow } from '../../hooks/useAdmitFlow';
import { AdmitSummaryDialog } from '../AdmitSummaryDialog';
import { VisitChangeDialog } from '../VisitChangeDialog';

interface AdmitDialogsProps {
  flow: ReturnType<typeof useAdmitFlow>;
}

/** The Visit change and Admit Summary dialogs of the flow, mounted only while open. */
export const AdmitDialogs = ({ flow }: AdmitDialogsProps) => {
  const { state } = flow;

  if (state.step === 'visit-change') {
    return (
      <VisitChangeDialog
        open
        visitType={flow.visitType}
        defaultVisitType={flow.defaultVisitType}
        onYes={() => flow.onAnswer('convert')}
        onContinue={() => flow.onAnswer('plain')}
        onClose={flow.onCancel}
      />
    );
  }
  if (state.step === 'summary') {
    return (
      <AdmitSummaryDialog
        open
        bed={state.bed}
        patientName={flow.patientName}
        patientId={flow.patientIdentifier}
        conceptName={flow.conceptName}
        noteState={flow.noteState}
        noteText={flow.noteText}
        readmissionNote={flow.readmissionNote}
        isPending={flow.isPending}
        onNoteChange={flow.setNoteText}
        onSubmit={() => flow.onConfirm(state)}
        onCancel={flow.onCancel}
      />
    );
  }
  return null;
};
