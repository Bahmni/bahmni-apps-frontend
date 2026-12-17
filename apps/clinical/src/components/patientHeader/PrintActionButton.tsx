import { SkeletonPlaceholder } from '@bahmni/design-system';
import {
  hasPrivilege,
  getFormattedPatientById,
  useTranslation,
} from '@bahmni/services';
import {
  DocumentPrintButton,
  fetchProgramDetailsForFields,
  programsQueryKeys,
  useNotification,
  usePatientUUID,
  useUserPrivilege,
  type PrintOption,
} from '@bahmni/widgets';
import { useQuery } from '@tanstack/react-query';
import jsonata from 'jsonata';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { PROGRAM_UUID_SEARCH_PARAMS_KEY } from '../../pages/constant';
import { useClinicalConfig } from '../../providers/clinicalConfig';
import styles from './styles/PatientHeader.module.scss';

interface ConditionInputs {
  privilegedOptions: PrintOption[];
  patient: unknown;
  program: unknown;
}

interface ConditionResult {
  options: PrintOption[];
  invalid: string[];
}

const evaluateConditions = async ({
  privilegedOptions,
  patient,
  program,
}: ConditionInputs): Promise<ConditionResult> => {
  const invalid: string[] = [];
  const matches = await Promise.all(
    privilegedOptions.map(async (option) => {
      if (!option.condition?.trim()) return true;
      try {
        return Boolean(
          await jsonata(option.condition).evaluate({ patient, program }),
        );
      } catch {
        invalid.push(option.templateId);
        return false;
      }
    }),
  );
  return {
    options: privilegedOptions.filter((_, i) => matches[i]),
    invalid,
  };
};

interface PrintActionButtonProps {
  printOptions?: PrintOption[];
  renderContext: React.ComponentProps<
    typeof DocumentPrintButton
  >['renderContext'];
  disabled?: boolean;
}

const PrintActionButton: React.FC<PrintActionButtonProps> = ({
  printOptions,
  renderContext,
  disabled,
}) => {
  const { t } = useTranslation();
  const { addNotification } = useNotification();
  const { userPrivileges } = useUserPrivilege();
  const { clinicalConfig } = useClinicalConfig();
  const patientUUID = usePatientUUID();
  const [searchParams] = useSearchParams();
  const programUuid = searchParams.get(PROGRAM_UUID_SEARCH_PARAMS_KEY);

  const privilegedOptions = useMemo(() => {
    if (!printOptions || !userPrivileges) return [];
    return printOptions.filter((option) =>
      hasPrivilege(userPrivileges, option.privileges),
    );
  }, [printOptions, userPrivileges]);

  const needsEvaluation = privilegedOptions.some((option) =>
    option.condition?.trim(),
  );

  const { data: patient, isLoading: isPatientLoading } = useQuery({
    queryKey: ['patient', patientUUID],
    queryFn: () => getFormattedPatientById(patientUUID!),
    enabled: !!patientUUID && needsEvaluation,
  });
  const { data: program, isLoading: isProgramLoading } = useQuery({
    queryKey: programsQueryKeys(programUuid!),
    queryFn: () =>
      fetchProgramDetailsForFields(
        programUuid!,
        clinicalConfig?.contextInformation?.program?.fields,
      ),
    enabled: !!programUuid && needsEvaluation,
  });

  const isContextLoading = isPatientLoading || isProgramLoading;
  const inputs = useMemo(
    () => ({ privilegedOptions, patient, program }),
    [privilegedOptions, patient, program],
  );
  const [evaluation, setEvaluation] = useState<
    (ConditionResult & { inputs: ConditionInputs }) | undefined
  >();

  useEffect(() => {
    if (!needsEvaluation || isContextLoading) return;
    let cancelled = false;
    void evaluateConditions(inputs).then((result) => {
      if (!cancelled) setEvaluation({ ...result, inputs });
    });
    return () => {
      cancelled = true;
    };
  }, [needsEvaluation, isContextLoading, inputs]);

  const result = evaluation?.inputs === inputs ? evaluation : undefined;

  const notifiedRef = useRef(new Set<string>());
  useEffect(() => {
    (result?.invalid ?? []).forEach((templateId) => {
      const condition = privilegedOptions.find(
        (option) => option.templateId === templateId,
      )?.condition;
      const key = `${templateId}:${condition}`;
      if (notifiedRef.current.has(key)) return;
      notifiedRef.current.add(key);
      addNotification({
        type: 'error',
        title: t('PRINT_OPTION_INVALID_CONDITION_TITLE'),
        message: t('PRINT_OPTION_INVALID_CONDITION_MESSAGE', { templateId }),
      });
    });
  }, [result, privilegedOptions, addNotification, t]);

  if (needsEvaluation && (isContextLoading || !result)) {
    return (
      <SkeletonPlaceholder
        className={styles.printButtonSkeleton}
        testId="print-options-skeleton"
      />
    );
  }

  return (
    <DocumentPrintButton
      printOptions={
        needsEvaluation ? (result?.options ?? []) : privilegedOptions
      }
      renderContext={renderContext}
      disabled={disabled}
      data-testid="print-clinical-card"
      size="md"
    />
  );
};

export default PrintActionButton;
