import { getBedTags } from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';
import { inpatientKeys } from '../constants/queryKeys';

/** The bed tag master data; never invalidated by tag assignment (FR-DATA-038). */
export const useBedTags = () =>
  useQuery({ queryKey: inpatientKeys.bedTags(), queryFn: getBedTags });
