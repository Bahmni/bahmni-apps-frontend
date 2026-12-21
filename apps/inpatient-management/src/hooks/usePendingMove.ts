import { useEffect, useState } from 'react';
import type { PendingMove } from '../domain/transferTypes';

/**
 * The transfer whose bed move failed, held in memory for "Retry bed move" (FR-XFER-006, FR-XFER-018): bound to its
 * patient, cleared on a patient change or when the row unmounts, never persisted and never carried to another patient.
 */
export const usePendingMove = (patientUuid: string) => {
  const [pendingMove, setPendingMove] = useState<PendingMove | null>(null);

  useEffect(() => {
    setPendingMove(null);
  }, [patientUuid]);

  return { pendingMove, setPendingMove };
};
