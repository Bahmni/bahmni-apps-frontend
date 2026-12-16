import type { ServiceRequest } from 'fhir/r4';

export interface CancellationDetails {
  readonly reason?: string;
  readonly note?: string;
  readonly cancelledBy?: string;
  readonly cancelledOn?: string;
}

export const hasCancellationDetails = (
  details?: CancellationDetails,
): details is CancellationDetails => Object.values(details ?? {}).some(Boolean);

export const extractCancellationDetails = (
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

export const getCancellationDetailsByReplacedId = (
  serviceRequests: ServiceRequest[],
): Map<string, CancellationDetails> => {
  const detailsByReplacedId = new Map<string, CancellationDetails>();

  serviceRequests.forEach((record) => {
    if (!record.replaces?.length) return;

    const details = extractCancellationDetails(record);
    if (!details) return;

    record.replaces.forEach((replaced) => {
      const replacedId = replaced.reference?.split('/').pop();
      if (replacedId) detailsByReplacedId.set(replacedId, details);
    });
  });

  return detailsByReplacedId;
};
