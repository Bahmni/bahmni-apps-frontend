import { useIsMutating } from '@tanstack/react-query';
import { ADT_MUTATION_KEY } from '../constants/admit';

/** True while any ADT mutation (admit, retry, and spec 007's transfer and discharge) is in flight (FR-ADMIT-001). */
export const useAdtPending = (): boolean =>
  useIsMutating({ mutationKey: ADT_MUTATION_KEY }) > 0;
