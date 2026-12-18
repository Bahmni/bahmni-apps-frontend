import { useQuery } from '@tanstack/react-query';
import { getBedTags } from '../services/bedTag';
import { inpatientKeys } from '../services/queryKeys';

/** The bed tag master data; never invalidated by tag assignment (FR-DATA-038). */
export const useBedTags = () =>
  useQuery({ queryKey: inpatientKeys.bedTags(), queryFn: getBedTags });
