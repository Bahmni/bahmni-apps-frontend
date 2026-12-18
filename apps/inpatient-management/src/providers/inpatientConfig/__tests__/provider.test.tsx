import { getConfig } from '@bahmni/services';
import {
  NotificationProvider,
  NotificationServiceComponent,
} from '@bahmni/widgets';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { axe } from 'jest-axe';
import { ReactNode } from 'react';
import { INPATIENT_CONFIG_URL } from '../constants';
import { useInpatientConfig } from '../hook';
import { InpatientConfigProvider } from '../provider';
import inpatientConfigSchema from '../schema.json';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getConfig: jest.fn(),
}));

const mockGetConfig = getConfig as jest.Mock;

const Consumer = () => {
  const { inpatientConfig } = useInpatientConfig();
  return (
    <div data-testid="consumer">{JSON.stringify(inpatientConfig ?? null)}</div>
  );
};

const renderProvider = (children: ReactNode = <Consumer />) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <NotificationProvider>
        <NotificationServiceComponent />
        <InpatientConfigProvider>{children}</InpatientConfigProvider>
      </NotificationProvider>
    </QueryClientProvider>,
  );
};

describe('InpatientConfigProvider', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('BM-SHELL-16: exposes body.config merged over the defaults after one request', async () => {
    mockGetConfig.mockResolvedValue({
      id: 'bahmni.adt',
      config: { enableIPDFeature: true, defaultVisitType: 'IPD' },
    });

    renderProvider();

    const consumer = await screen.findByTestId('consumer');
    expect(JSON.parse(consumer.textContent ?? '')).toMatchObject({
      enableIPDFeature: true,
      defaultVisitType: 'IPD',
      wardListPrintEnabled: false,
      colorForTags: [],
    });
    expect(mockGetConfig).toHaveBeenCalledTimes(1);
    expect(mockGetConfig).toHaveBeenCalledWith(
      INPATIENT_CONFIG_URL,
      inpatientConfigSchema,
    );
  });

  it('BM-SHELL-17: a missing config shows the translated error panel, a raw-key toast, no Retry and no children', async () => {
    mockGetConfig.mockRejectedValue(new Error('CONFIG_ERROR_NOT_FOUND'));

    renderProvider();

    const panel = await screen.findByTestId('inpatient-config-error-test-id');
    expect(panel).toHaveAttribute('id', 'inpatient-config-error');
    expect(panel).toHaveTextContent('Inpatient Management Config Error');
    expect(panel).toHaveTextContent(
      'Unable to load Inpatient Management Config. Please try refreshing the page.',
    );
    expect(await screen.findByText('CONFIG_ERROR_NOT_FOUND')).toBeVisible();
    const toasts = screen.getAllByRole('status');
    expect(toasts).toHaveLength(1);
    expect(toasts[0]).toHaveTextContent('Inpatient Management Config Error');
    expect(toasts[0]).toHaveTextContent('CONFIG_ERROR_NOT_FOUND');
    expect(panel).not.toHaveTextContent('CONFIG_ERROR_NOT_FOUND');
    expect(screen.queryByRole('button', { name: /retry/i })).toBeNull();
    expect(screen.queryByTestId('consumer')).toBeNull();
  });

  it('BM-SHELL-26: the config error state has no axe violations', async () => {
    mockGetConfig.mockRejectedValue(new Error('CONFIG_ERROR_NOT_FOUND'));

    const { container } = renderProvider();
    await screen.findByTestId('inpatient-config-error-test-id');

    expect(await axe(container)).toHaveNoViolations();
  });

  it('BM-SHELL-26: the config loading state has no axe violations', async () => {
    mockGetConfig.mockReturnValue(new Promise(() => {}));

    const { container } = renderProvider();

    await waitFor(() =>
      expect(
        screen.getByTestId('inpatient-config-loader-test-id'),
      ).toBeVisible(),
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
