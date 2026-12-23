import { useTranslation } from '@bahmni/services';
import { useNotification } from '@bahmni/widgets';
import type { Identifier, Patient } from 'fhir/r4';
import { useCallback, useEffect, useRef, useState } from 'react';
import { withSavedIdentifiers } from '../utils/duplicatePatientView';
import { DuplicateCheckFailedError } from '../utils/duplicatesFoundError';
import { useDuplicateCheck } from './useDuplicateCheck';

export enum DuplicateReviewOutcome {
  PROCEED = 'PROCEED',
  HOLD = 'HOLD',
}

export interface DuplicateReviewData {
  duplicatePatients: Patient[];
  currentPatient: Patient;
}

interface UseDuplicateReviewOptions {
  savedIdentifiers?: Identifier[];
}

export const useDuplicateReview = ({
  savedIdentifiers,
}: UseDuplicateReviewOptions = {}) => {
  const { t } = useTranslation();
  const { addNotification } = useNotification();
  const {
    isEnabled,
    featureURL: duplicateFeatureURL,
    isTrustedOrigin: isTrustedDuplicateOrigin,
    findDuplicates,
  } = useDuplicateCheck();

  const [duplicateReviewData, setDuplicateReviewData] =
    useState<DuplicateReviewData | null>(null);
  const settleReview = useRef<
    ((outcome: DuplicateReviewOutcome) => void) | null
  >(null);

  const finishDuplicateReview = useCallback(
    (outcome: DuplicateReviewOutcome) => {
      setDuplicateReviewData(null);
      settleReview.current?.(outcome);
      settleReview.current = null;
    },
    [],
  );

  const reviewDuplicates = (
    duplicatePatients: Patient[],
    currentPatient: Patient,
  ) => {
    setDuplicateReviewData({ duplicatePatients, currentPatient });
    return new Promise<DuplicateReviewOutcome>((resolve) => {
      settleReview.current = resolve;
    });
  };

  const checkDuplicates = async (payload: Patient) => {
    let duplicates: Patient[];
    try {
      duplicates = await findDuplicates(payload);
    } catch {
      addNotification({
        type: 'error',
        title: t('ERROR_CHECKING_DUPLICATES'),
        message: t('ERROR_CHECKING_DUPLICATES_MESSAGE'),
      });
      throw new DuplicateCheckFailedError();
    }
    if (duplicates.length === 0) return duplicates;

    const outcome = await reviewDuplicates(
      duplicates,
      withSavedIdentifiers(payload, savedIdentifiers),
    );
    return outcome === DuplicateReviewOutcome.PROCEED ? [] : duplicates;
  };

  useEffect(
    () => () => settleReview.current?.(DuplicateReviewOutcome.HOLD),
    [],
  );

  return {
    checkDuplicates: isEnabled ? checkDuplicates : undefined,
    duplicateReviewData,
    finishDuplicateReview,
    duplicateFeatureURL,
    isTrustedDuplicateOrigin,
  };
};
