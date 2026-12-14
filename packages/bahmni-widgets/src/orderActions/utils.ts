import type { ServiceRequest } from 'fhir/r4';
import type { CancellationDetails } from './models';

export const toCancellationDetails = (
  record?: ServiceRequest,
): CancellationDetails | undefined => {
  if (!record) return undefined;
  const reasonCode = record.reasonCode?.[0];
  const reason = reasonCode?.text ?? reasonCode?.coding?.[0]?.display;
  const note = record.note?.[0]?.text;
  const cancelledBy = record.requester?.display;
  const cancelledOn = record.authoredOn;
  if (!reason && !note && !cancelledBy && !cancelledOn) return undefined;
  return {
    ...(reason && { reason }),
    ...(note && { note }),
    ...(cancelledBy && { cancelledBy }),
    ...(cancelledOn && { cancelledOn }),
  };
};
