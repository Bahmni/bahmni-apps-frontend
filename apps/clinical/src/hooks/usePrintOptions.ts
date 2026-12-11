import { hasPrivilege } from '@bahmni/services';
import {
  useProgramDetails,
  type PrintOption,
  type ProgramField,
} from '@bahmni/widgets';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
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

  const conditionKey = privilegedOptions
    .map((o) => `${o.templateId}:${o.condition ?? ''}`)
    .join('|');
  const isReady = needsEvaluation ? !!patient && !isProgramLoading : true;

  const { data: evaluated, isLoading: isEvaluating } = useQuery({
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

  if (!needsEvaluation) {
    return { printOptions: privilegedOptions, isLoading: false };
  }
  return {
    printOptions: evaluated ?? [],
    isLoading: !isReady || isEvaluating,
  };
};
