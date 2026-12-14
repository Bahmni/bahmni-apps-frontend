import { hasPrivilege, useTranslation } from '@bahmni/services';
import {
  useNotification,
  useProgramDetails,
  type PrintOption,
  type ProgramField,
} from '@bahmni/widgets';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useRef } from 'react';
import { filterPrintOptionsByCondition } from '../utils/printOptionConditions';

interface UsePrintOptionsParams {
  printOptions?: PrintOption[];
  userPrivileges: Parameters<typeof hasPrivilege>[0] | null | undefined;
  patient?: unknown;
  patientUUID?: string | null;
  programUUID?: string | null;
  programFields?: ProgramField[];
}

// Resolves the print options visible filters by privilege then each option's JSONata `condition`

export const usePrintOptions = ({
  printOptions,
  userPrivileges,
  patient,
  patientUUID,
  programUUID,
  programFields,
}: UsePrintOptionsParams) => {
  const privilegedOptions = useMemo(() => {
    if (!printOptions || !userPrivileges) return [];
    return printOptions.filter((option) =>
      hasPrivilege(userPrivileges, option.privileges),
    );
  }, [printOptions, userPrivileges]);

  const needsEvaluation = privilegedOptions.some((o) => o.condition?.trim());
  const needsProgram = needsEvaluation && !!programUUID;

  const {
    data: program,
    isLoading: isProgramLoading,
    dataUpdatedAt,
  } = useProgramDetails(programUUID, programFields, needsProgram);

  const { t } = useTranslation();
  const { addNotification } = useNotification();
  const notifiedRef = useRef(new Set<string>());

  const conditionKey = privilegedOptions
    .map((o) => `${o.templateId}:${o.condition ?? ''}`)
    .join('|');
  const isReady = needsEvaluation ? !!patient && !isProgramLoading : true;

  const { data: result, isLoading: isEvaluating } = useQuery({
    queryKey: [
      'printOptions',
      conditionKey,
      patientUUID,
      programUUID,
      dataUpdatedAt,
    ],
    queryFn: () =>
      filterPrintOptionsByCondition(privilegedOptions, {
        patient,
        program,
      }),
    enabled: needsEvaluation && isReady,
  });

  useEffect(() => {
    const invalid = result?.invalid ?? [];
    invalid.forEach((templateId) => {
      const condition = privilegedOptions.find(
        (o) => o.templateId === templateId,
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

  if (!needsEvaluation) {
    return { printOptions: privilegedOptions, isLoading: false };
  }
  return {
    printOptions: result?.options ?? [],
    isLoading: !isReady || isEvaluating,
  };
};
