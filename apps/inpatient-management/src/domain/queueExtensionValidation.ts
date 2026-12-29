import type { AppExtensionsResponse } from '@bahmni/services';
import Ajv2019 from 'ajv/dist/2019';
import type { QueueExtensionMap } from '../types/queue';
import queueExtensionSchema from './queueExtensionSchema.json';

/** Same messages as `getConfig` of `@bahmni/services` (an empty body, then a body that fails the schema). */
export const QUEUE_CONFIG_NOT_FOUND = 'CONFIG_ERROR_NOT_FOUND';
export const QUEUE_CONFIG_INVALID = 'CONFIG_ERROR_VALIDATION_FAILED';

const validateExtensions = new Ajv2019().compile(queueExtensionSchema);

/**
 * The raw `ipd/extension.json` checked against the queue schema (`queueExtensionSchema.json`) and returned unchanged.
 * An empty body or a body that does not match throws, which is the config error state of the page (FR-QUEUE-001).
 */
export const validateQueueExtensions = (
  raw: AppExtensionsResponse | null | undefined,
): QueueExtensionMap => {
  if (!raw) throw new Error(QUEUE_CONFIG_NOT_FOUND);
  if (!validateExtensions(raw)) throw new Error(QUEUE_CONFIG_INVALID);
  return raw;
};
