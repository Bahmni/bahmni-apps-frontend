import { getProgramByUUID, getEpisodeOfCare } from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { EPISODE_OF_CARE_FIELDS } from './constants';
import { ProgramDetailsViewModel, ProgramField } from './model';
import {
  createProgramDetailsViewModel,
  extractProgramAttributeNames,
} from './utils';

const fetchProgramDetails = async (
  programUUID: string,
  programAttributes: string[],
  hasEpisodeOfCareField: boolean,
): Promise<ProgramDetailsViewModel> => {
  const response = await getProgramByUUID(programUUID);
  if (hasEpisodeOfCareField && response.episodeUuid) {
    const episodeOfCare = await getEpisodeOfCare(response.episodeUuid);
    return createProgramDetailsViewModel(
      response,
      programAttributes,
      episodeOfCare,
    );
  }
  return createProgramDetailsViewModel(response, programAttributes);
};

export const useProgramDetails = (
  programUUID: string | null | undefined,
  fields: ProgramField[] | undefined,
  enabled = true,
) => {
  const programAttributes = useMemo(
    () => extractProgramAttributeNames(fields),
    [fields],
  );
  const hasEpisodeOfCareField = useMemo(
    () => (fields ?? []).some((f) => EPISODE_OF_CARE_FIELDS.includes(f.name)),
    [fields],
  );

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['programs', programUUID],
    queryFn: () =>
      fetchProgramDetails(
        programUUID!,
        programAttributes,
        hasEpisodeOfCareField,
      ),
    enabled: !!programUUID && enabled,
  });

  return { program: data, isLoading, isError, refetch };
};
