import type { InputControl } from '../components/forms/models';

const ORDER_CANCELLED_ERROR_CODE = 'ORDER_CANCELLED';
const ORDER_CANCELLED_ERROR_KEY = 'ERROR_ORDER_CANCELLED';
const ORDER_COMPLETED_ERROR_CODES = [
  'CANCEL_ALL_TASKS_COMPLETED',
  'CANCEL_REPORT_SUBMITTED',
];
const ORDER_COMPLETED_ERROR_KEY = 'ERROR_ORDER_COMPLETED';

const getResponseText = (error: Error): string => {
  const cause = error.cause as { response?: { data?: unknown } } | undefined;
  const data = cause?.response?.data;
  if (!data) return '';
  return typeof data === 'string' ? data : JSON.stringify(data);
};

const getOrderStateErrorKey = (error: Error): string | undefined => {
  const text = getResponseText(error);
  if (text.includes(ORDER_CANCELLED_ERROR_CODE)) {
    return ORDER_CANCELLED_ERROR_KEY;
  }
  if (ORDER_COMPLETED_ERROR_CODES.some((code) => text.includes(code))) {
    return ORDER_COMPLETED_ERROR_KEY;
  }
  return undefined;
};

export const createOrderStateErrorHandler =
  (reset: () => void): NonNullable<InputControl['onSubmitError']> =>
  (error, { closePad, showError }) => {
    const key = getOrderStateErrorKey(error);
    if (!key) return false;
    showError(key);
    reset();
    closePad();
    return true;
  };
