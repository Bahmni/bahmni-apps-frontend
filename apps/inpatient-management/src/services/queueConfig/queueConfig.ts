import { getConfig } from '@bahmni/services';
import { QUEUE_CONFIG_URL } from './constants';
import type { QueueExtensionMap } from './models';
import queueExtensionSchema from './schema.json';

/** GET ipd/extension.json: the raw object map of extension entries (validated against schema.json). */
export const getQueueExtensions = (): Promise<QueueExtensionMap> =>
  getConfig<QueueExtensionMap>(QUEUE_CONFIG_URL, queueExtensionSchema);
