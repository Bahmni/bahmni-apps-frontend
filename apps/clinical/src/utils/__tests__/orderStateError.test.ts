import { createOrderStateErrorHandler } from '../orderStateError';

const bundleError = (diagnostics: string) =>
  new Error('Invalid input parameters.', {
    cause: {
      response: {
        data: {
          resourceType: 'OperationOutcome',
          issue: [{ severity: 'error', code: 'processing', diagnostics }],
        },
      },
    },
  });

describe('createOrderStateErrorHandler', () => {
  const reset = jest.fn();
  const closePad = jest.fn();
  const showError = jest.fn();
  const handler = createOrderStateErrorHandler(reset);

  beforeEach(() => jest.clearAllMocks());

  it.each([
    ['ORDER_CANCELLED: order cancelled', 'ERROR_ORDER_CANCELLED'],
    ['CANCEL_ALL_TASKS_COMPLETED: done', 'ERROR_ORDER_COMPLETED'],
    ['CANCEL_REPORT_SUBMITTED: done', 'ERROR_ORDER_COMPLETED'],
  ])(
    'handles "%s" by notifying %s, resetting and closing',
    (diagnostics, key) => {
      const handled = handler(bundleError(diagnostics), {
        closePad,
        showError,
      });

      expect(handled).toBe(true);
      expect(showError).toHaveBeenCalledWith(key);
      expect(reset).toHaveBeenCalled();
      expect(closePad).toHaveBeenCalled();
    },
  );

  it.each([
    ['unrelated diagnostics', bundleError('something else')],
    ['no cause', new Error('Invalid input parameters.')],
  ])('does not handle the error for %s', (_, error) => {
    expect(handler(error, { closePad, showError })).toBe(false);

    expect(showError).not.toHaveBeenCalled();
    expect(reset).not.toHaveBeenCalled();
    expect(closePad).not.toHaveBeenCalled();
  });
});
