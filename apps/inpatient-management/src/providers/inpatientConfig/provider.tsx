import { getConfig } from '@bahmni/services';
import { createConfigProvider } from '@bahmni/widgets';
import { inpatientKeys } from '../../constants/queryKeys';
import { INPATIENT_CONFIG_DEFAULTS, INPATIENT_CONFIG_URL } from './constants';
import { InpatientConfigContext } from './context';
import {
  InpatientConfig,
  InpatientConfigContextType,
  RawInpatientConfig,
} from './models';
import inpatientConfigSchema from './schema.json';

/** Legacy `config` object with the legacy defaults applied (FR-SHELL-016). */
export const mapInpatientConfig = (
  data: RawInpatientConfig | null | undefined,
): InpatientConfig | null | undefined =>
  data === null || data === undefined
    ? data
    : { ...INPATIENT_CONFIG_DEFAULTS, ...data.config };

export const InpatientConfigProvider = createConfigProvider<
  RawInpatientConfig,
  InpatientConfigContextType
>({
  context: InpatientConfigContext,
  queryKey: inpatientKeys.config,
  queryFn: () =>
    getConfig<RawInpatientConfig>(INPATIENT_CONFIG_URL, inpatientConfigSchema),
  valueMapper: (data, isLoading, error) => ({
    inpatientConfig: mapInpatientConfig(data),
    isLoading,
    error,
  }),
  id: 'inpatient-config',
  name: 'Inpatient Management Config',
  displayName: 'InpatientConfigProvider',
});
