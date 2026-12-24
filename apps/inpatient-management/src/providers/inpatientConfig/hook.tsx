import { createConfigHook } from '@bahmni/widgets';
import { InpatientConfigContext } from './context';
import { InpatientConfigContextType } from './models';

export const useInpatientConfig = createConfigHook<InpatientConfigContextType>(
  InpatientConfigContext,
  'useInpatientConfig',
  'InpatientConfigProvider',
);
