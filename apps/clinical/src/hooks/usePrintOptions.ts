import { hasPrivilege, useTranslation } from '@bahmni/services';
import { useNotification, type PrintOption } from '@bahmni/widgets';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useRef } from 'react';
import { filterPrintOptionsByCondition } from '../utils/printOptionConditions';
import { useClinicalAppData } from './useClinicalAppData';

interface UsePrintOptionsParams {
  printOptions?: PrintOption[];
  userPrivileges: Parameters<typeof hasPrivilege>[0] | null | undefined;
  patient?: unknown;
  patientUUID?: string | null;
}

// Resolves the print options visible filters by privilege then each option's JSONata `condition`

export const usePrintOptions = ({
  printOptions,
  userPrivileges,
  patient,
  patientUUID,
}: UsePrintOptionsParams) => {
  const privilegedOptions = useMemo(() => {
    if (!printOptions || !userPrivileges) return [];
    return printOptions.filter((option) =>
      hasPrivilege(userPrivileges, option.privileges),
    );
  }, [printOptions, userPrivileges]);

  const needsEvaluation = privilegedOptions.some((o) => o.condition?.trim());

  // Program (EOC) details come from the clinical context; no extra API call.
  const { program, isProgramLoading, activeEpisodeId } = useClinicalAppData();

  const { t } = useTranslation();
  const { addNotification } = useNotification();
  const notifiedRef = useRef(new Set<string>());

  const conditionKey = privilegedOptions
    .map((o) => `${o.templateId}:${o.condition ?? ''}`)
    .join('|');

  const { data: result, isLoading: isEvaluating } = useQuery({
    queryKey: [
      'printOptions',
      conditionKey,
      patientUUID,
      activeEpisodeId,
      program,
    ],
    queryFn: () =>
      filterPrintOptionsByCondition(privilegedOptions, {
        patient,
        program,
      }),
    // Wait for the program from context, or conditions would run against nothing.
    enabled: needsEvaluation && !isProgramLoading,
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
    isLoading: isProgramLoading || isEvaluating,
  };
};
