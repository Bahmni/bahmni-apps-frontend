import { renderHook } from '@testing-library/react';
import { useAdtNotify } from '../useAdtNotify';

const mockAddNotification = jest.fn();

jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  useNotification: () => ({ addNotification: mockAddNotification }),
}));

beforeEach(() => {
  jest.resetAllMocks();
});

describe('useAdtNotify', () => {
  it('FR-XFER-006, FR-DISCH-007: success and info time out after 4 s, errors and warnings stay', () => {
    const { result } = renderHook(() => useAdtNotify());

    result.current.notify('success', 'XFER_OK', 'done');
    result.current.notify('info', 'INFO', 'note');
    result.current.notify('error', 'ERR', 'failed');
    result.current.notify('warning', 'WARN', 'careful');

    expect(
      mockAddNotification.mock.calls.map(([n]) => [n.type, n.timeout]),
    ).toEqual([
      ['success', 4000],
      ['info', 4000],
      ['error', undefined],
      ['warning', undefined],
    ]);
  });

  it('AD-12: a failure adds the server explanation only when the response carries one', () => {
    const { result } = renderHook(() => useAdtNotify());
    const withDetail = Object.assign(new Error('failed'), {
      cause: Object.assign(new Error('Request failed'), {
        isAxiosError: true,
        response: {
          status: 500,
          data: { error: { message: 'Foo: Bar failed' } },
        },
      }),
    });

    result.current.notifyFailure(withDetail, 'ERR_TITLE', 'GENERIC');
    result.current.notifyFailure(new Error('plain'), 'ERR_TITLE', 'GENERIC');

    expect(mockAddNotification.mock.calls[0][0].message).toContain(
      '(Bar failed)',
    );
    expect(mockAddNotification.mock.calls[1][0].message).not.toContain('(');
  });
});
