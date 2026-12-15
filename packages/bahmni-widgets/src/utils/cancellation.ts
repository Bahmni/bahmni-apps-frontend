import type { ServiceRequest } from 'fhir/r4';
import type { CancellationDetails } from './models';

/**
 * Reads the cancellation details from the record that cancelled an order (the ServiceRequest that
 * replaces it): the reason (reasonCode), the note, who cancelled it (requester) and when (authoredOn).
 * @param record - The cancellation ServiceRequest
 * @returns The details, or undefined when the record carries none
 */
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

/**
 * Maps each cancelled order to its cancellation details, using the cancellation records found in
 * the same list. A cancellation record is the ServiceRequest that replaces the order it cancels
 * (it has a `replaces` field), so its `replaces` references give the cancelled order ids.
 * Orders whose cancellation record is not in the list, or carries no details, are left out.
 * @param serviceRequests - ServiceRequests from a list bundle
 * @returns Map of cancelled order id to its cancellation details
 */
export const getCancellationDetailsByReplacedId = (
  serviceRequests: ServiceRequest[],
): Map<string, CancellationDetails> => {
  const detailsByReplacedId = new Map<string, CancellationDetails>();

  serviceRequests.forEach((record) => {
    if (!record.replaces?.length) return;

    const details = extractCancellationDetails(record);
    if (!details) return;

    record.replaces.forEach((replaced) => {
      // References look like "ServiceRequest/<id>"; a bare id is also accepted.
      const replacedId = replaced.reference?.split('/').pop();
      if (replacedId) detailsByReplacedId.set(replacedId, details);
    });
  });

  return detailsByReplacedId;
};
