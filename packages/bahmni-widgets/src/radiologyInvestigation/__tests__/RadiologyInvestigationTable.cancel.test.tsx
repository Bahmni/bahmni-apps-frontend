import {
  dispatchConsultationStart,
  getCancellationRecord,
  getCategoryUuidFromOrderTypes,
  getDiagnosticReports,
  getPatientRadiologyInvestigationBundleWithImagingStudy,
  useSubscribeConsultationSaved,
  useTranslation,
  type UserPrivilege,
} from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Bundle, ServiceRequest } from 'fhir/r4';
import { useNotification } from '../../notification';
import { UserPrivilegeContext } from '../../userPrivileges/UserPrivilegeContext';
import { createMockServiceRequest, mockCategoryUuid } from '../__mocks__/mocks';
import RadiologyInvestigationTable from '../RadiologyInvestigationTable';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  useTranslation: jest.fn(),
  getCategoryUuidFromOrderTypes: jest.fn(),
  getPatientRadiologyInvestigationBundleWithImagingStudy: jest.fn(),
  getCancellationRecord: jest.fn(),
  getDiagnosticReports: jest.fn(),
  dispatchAuditEvent: jest.fn(),
  dispatchConsultationStart: jest.fn(),
  useSubscribeConsultationSaved: jest.fn(),
}));
jest.mock('../../genericServiceRequest/utils', () => ({
  getStatusDotClassName: jest.fn().mockReturnValue(''),
}));
jest.mock('../../notification', () => ({ useNotification: jest.fn() }));
jest.mock('../../hooks/usePatientUUID', () => ({
  usePatientUUID: jest.fn(() => 'test-patient-uuid'),
}));
jest.mock('../../radiologyInvestigationReport', () => ({
  RadiologyInvestigationReport: () => <div />,
}));
jest.mock('../QualityAssessment', () => ({ QualityAssessment: () => <div /> }));

const CANCEL_PRIVILEGE = [
  { name: 'app:clinical:cancelOrder' },
] as UserPrivilege[];

const CANCEL_ACTION = {
  label: 'CANCEL_ACTION_LABEL',
  type: 'cancel',
  encounterType: 'Consultation',
  requiredPrivilege: ['app:clinical:cancelOrder'],
};

const bundleOf = (...orders: ServiceRequest[]): Bundle => ({
  resourceType: 'Bundle',
  type: 'searchset',
  entry: orders.map((resource) => ({ resource })),
});

const cancellationRecord = createMockServiceRequest({
  id: 'cancel-record',
  status: 'completed',
  replaces: [{ reference: 'ServiceRequest/order-1' }],
  reasonCode: [{ text: 'Duplicate order' }],
  note: [{ text: 'ordered twice' }],
  requester: { display: 'Sarah Johnson' },
  authoredOn: '2026-11-27T12:10:48+00:00',
});

const renderTable = (
  privileges: UserPrivilege[] | null,
  config: Record<string, unknown> = {
    orderType: 'Radiology order',
    groupLinkedOrders: true,
    actions: [CANCEL_ACTION],
  },
) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <UserPrivilegeContext.Provider
      value={{
        userPrivileges: privileges,
        setUserPrivileges: jest.fn(),
        isLoading: false,
        setIsLoading: jest.fn(),
        error: null,
        setError: jest.fn(),
      }}
    >
      <QueryClientProvider client={queryClient}>
        <RadiologyInvestigationTable config={config} />
      </QueryClientProvider>
    </UserPrivilegeContext.Provider>,
  );
};

const mockOrders = (...orders: ServiceRequest[]) =>
  (
    getPatientRadiologyInvestigationBundleWithImagingStudy as jest.Mock
  ).mockResolvedValue(bundleOf(...orders));

describe('RadiologyInvestigationTable cancel action', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useTranslation as jest.Mock).mockReturnValue({
      t: (key: string) => key,
    });
    (useNotification as jest.Mock).mockReturnValue({
      addNotification: jest.fn(),
    });
    (getCategoryUuidFromOrderTypes as jest.Mock).mockResolvedValue(
      mockCategoryUuid,
    );
    (getDiagnosticReports as jest.Mock).mockResolvedValue(bundleOf());
    (getCancellationRecord as jest.Mock).mockResolvedValue(undefined);
    (useSubscribeConsultationSaved as jest.Mock).mockImplementation(() => {});
  });

  it('shows the Actions column and a Cancel item for an open parent order', async () => {
    mockOrders(createMockServiceRequest({ id: 'order-1' }));
    renderTable(CANCEL_PRIVILEGE);

    expect(await screen.findByText('ACTIONS')).toBeInTheDocument();
    expect(screen.getByTestId('order-1-actions-menu')).toBeInTheDocument();
  });

  it('hides the Actions column when no cancel action is configured', async () => {
    mockOrders(createMockServiceRequest({ id: 'order-1' }));
    renderTable(CANCEL_PRIVILEGE, {
      orderType: 'Radiology order',
      groupLinkedOrders: true,
    });

    await screen.findByText('Chest X-Ray');
    expect(screen.queryByText('ACTIONS')).not.toBeInTheDocument();
  });

  it('uses the label and encounter type of the configured cancel action', async () => {
    mockOrders(createMockServiceRequest({ id: 'order-1' }));
    renderTable(CANCEL_PRIVILEGE, {
      orderType: 'Radiology order',
      actions: [
        {
          ...CANCEL_ACTION,
          label: 'CUSTOM_CANCEL_LABEL',
          encounterType: 'Radiology Cancel',
        },
      ],
    });

    await userEvent.click(await screen.findByTestId('order-1-actions-menu'));
    expect(await screen.findByText('CUSTOM_CANCEL_LABEL')).toBeInTheDocument();
    await userEvent.click(screen.getByTestId('order-1-action-cancel'));
    expect(dispatchConsultationStart).toHaveBeenCalledWith(
      expect.objectContaining({
        context: { encounterType: 'Radiology Cancel' },
      }),
    );
  });

  it('hides the Actions column without the cancel privilege', async () => {
    mockOrders(createMockServiceRequest({ id: 'order-1' }));
    renderTable([{ name: 'something:else' }] as UserPrivilege[]);

    await screen.findByText('Chest X-Ray');
    expect(screen.queryByText('ACTIONS')).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('order-1-actions-menu'),
    ).not.toBeInTheDocument();
  });

  it.each(['completed', 'revoked'])(
    'has no Cancel item for a %s order',
    async (status) => {
      mockOrders(
        createMockServiceRequest({
          id: 'order-1',
          status: status as ServiceRequest['status'],
        }),
      );
      renderTable(CANCEL_PRIVILEGE);

      await screen.findByText('ACTIONS');
      expect(
        screen.queryByTestId('order-1-actions-menu'),
      ).not.toBeInTheDocument();
    },
  );

  it('shows a Cancel item for a CSP (billing exempt) order', async () => {
    mockOrders(
      createMockServiceRequest({
        id: 'csp-1',
        extension: [
          {
            url: 'http://fhir.bahmni.org/ext/service-request/isbillingexempt',
            valueBoolean: true,
          },
        ],
      }),
    );
    renderTable(CANCEL_PRIVILEGE);

    expect(await screen.findByTestId('csp-1-actions-menu')).toBeInTheDocument();
  });

  it('has no Cancel item for a linked retake or additional order', async () => {
    mockOrders(
      createMockServiceRequest({ id: 'parent-1' }),
      createMockServiceRequest({
        id: 'retake-1',
        basedOn: [{ reference: 'ServiceRequest/parent-1' }],
      }),
    );
    renderTable(CANCEL_PRIVILEGE);

    await screen.findByTestId('parent-1-actions-menu');
    expect(
      screen.queryByTestId('retake-1-actions-menu'),
    ).not.toBeInTheDocument();
  });

  it('opens the cancel panel for the order when Cancel is chosen', async () => {
    mockOrders(createMockServiceRequest({ id: 'order-1' }));
    renderTable(CANCEL_PRIVILEGE);

    await userEvent.click(await screen.findByTestId('order-1-actions-menu'));
    await userEvent.click(await screen.findByTestId('order-1-action-cancel'));

    expect(dispatchConsultationStart).toHaveBeenCalledWith({
      context: { encounterType: 'Consultation' },
      action: {
        type: 'delete',
        resources: [
          expect.objectContaining({
            resourceType: 'ServiceRequest',
            id: 'order-1',
            code: { text: 'Chest X-Ray' },
          }),
        ],
      },
    });
  });

  it('keeps a cancelled order in the list and drops its cancellation record', async () => {
    mockOrders(
      createMockServiceRequest({
        id: 'order-1',
        status: 'revoked',
        code: { text: 'Cancelled X-Ray' },
      }),
      createMockServiceRequest({
        id: 'cancel-record',
        code: { text: 'Cancellation record' },
        replaces: [{ reference: 'ServiceRequest/order-1' }],
      }),
    );
    renderTable(CANCEL_PRIVILEGE);

    expect(await screen.findByText('Cancelled X-Ray')).toBeInTheDocument();
    expect(screen.queryByText('Cancellation record')).not.toBeInTheDocument();
  });

  it('shows cancellation details from the cancellation record in a tooltip', async () => {
    mockOrders(createMockServiceRequest({ id: 'order-1', status: 'revoked' }));
    (getCancellationRecord as jest.Mock).mockResolvedValue(cancellationRecord);
    renderTable(CANCEL_PRIVILEGE);

    expect(
      await screen.findByTestId('order-1-cancellation-tooltip'),
    ).toBeInTheDocument();
    await userEvent.click(
      within(screen.getByTestId('order-1-cancellation-tooltip')).getByRole(
        'button',
      ),
    );
    await waitFor(() =>
      expect(
        screen.getByTestId('order-1-cancellation-details'),
      ).toHaveTextContent('Duplicate order'),
    );
    const lines = Array.from(
      screen.getByTestId('order-1-cancellation-details').children,
    ).map((line) => line.textContent);
    expect(lines).toEqual([
      'ORDER_CANCELLATION_NOTE',
      'Duplicate order',
      'ordered twice',
      expect.stringMatching(/ORDER_CANCELLED_BY Sarah Johnson$/),
    ]);
    expect(lines[3]).toMatch(/^\d{2}\/\d{2}\/\d{4}/);
  });

  it('shows the cancellation details from the cancellation record in the list without fetching it', async () => {
    mockOrders(
      createMockServiceRequest({ id: 'order-1', status: 'revoked' }),
      cancellationRecord,
    );
    renderTable(CANCEL_PRIVILEGE);

    await userEvent.click(
      within(
        await screen.findByTestId('order-1-cancellation-tooltip'),
      ).getByRole('button'),
    );
    const lines = Array.from(
      (await screen.findByTestId('order-1-cancellation-details')).children,
    ).map((line) => line.textContent);
    expect(lines).toEqual([
      'ORDER_CANCELLATION_NOTE',
      'Duplicate order',
      'ordered twice',
      expect.stringMatching(/ORDER_CANCELLED_BY Sarah Johnson$/),
    ]);
    expect(getCancellationRecord).not.toHaveBeenCalled();
  });

  it('fetches the cancellation record only for the cancelled orders whose record is not in the list', async () => {
    mockOrders(
      createMockServiceRequest({ id: 'order-1', status: 'revoked' }),
      cancellationRecord,
      createMockServiceRequest({ id: 'order-2', status: 'revoked' }),
    );
    renderTable(CANCEL_PRIVILEGE);

    await screen.findByTestId('order-1-cancellation-tooltip');
    await waitFor(() =>
      expect(getCancellationRecord).toHaveBeenCalledWith('order-2'),
    );
    expect(getCancellationRecord).toHaveBeenCalledTimes(1);
    expect(getCancellationRecord).not.toHaveBeenCalledWith('order-1');
  });

  it('shows the note captured at ordering in the cancellation tooltip before the cancellation note', async () => {
    mockOrders(
      createMockServiceRequest({
        id: 'order-1',
        status: 'revoked',
        note: [{ text: 'please prepare patient' }],
      }),
    );
    (getCancellationRecord as jest.Mock).mockResolvedValue(cancellationRecord);
    renderTable(CANCEL_PRIVILEGE);

    await userEvent.click(
      within(
        await screen.findByTestId('order-1-cancellation-tooltip'),
      ).getByRole('button'),
    );
    const lines = Array.from(
      (await screen.findByTestId('order-1-cancellation-details')).children,
    ).map((line) => line.textContent);
    expect(lines).toEqual([
      'please prepare patient',
      'ORDER_CANCELLATION_NOTE',
      'Duplicate order',
      'ordered twice',
      expect.stringMatching(/ORDER_CANCELLED_BY Sarah Johnson$/),
    ]);
  });

  it('shows the cancellation note once when the order note is that same note', async () => {
    mockOrders(
      createMockServiceRequest({
        id: 'order-1',
        status: 'revoked',
        note: [{ text: 'ordered twice' }],
      }),
    );
    (getCancellationRecord as jest.Mock).mockResolvedValue(cancellationRecord);
    renderTable(CANCEL_PRIVILEGE);

    await userEvent.click(
      within(
        await screen.findByTestId('order-1-cancellation-tooltip'),
      ).getByRole('button'),
    );
    const lines = Array.from(
      (await screen.findByTestId('order-1-cancellation-details')).children,
    ).map((line) => line.textContent);
    expect(lines.filter((line) => line === 'ordered twice')).toHaveLength(1);
    expect(lines[0]).toBe('ORDER_CANCELLATION_NOTE');
  });

  it('sits beside the test name and leaves the status as a plain tag', async () => {
    mockOrders(createMockServiceRequest({ id: 'order-1', status: 'revoked' }));
    (getCancellationRecord as jest.Mock).mockResolvedValue(cancellationRecord);
    renderTable(CANCEL_PRIVILEGE);

    const tooltip = await screen.findByTestId('order-1-cancellation-tooltip');
    expect(
      screen.getByTestId('order-1-test-name-test-id').contains(tooltip),
    ).toBe(true);
    expect(screen.getByTestId('order-1-status').contains(tooltip)).toBe(false);
  });

  it('shows only the reason when the cancellation record has no note', async () => {
    mockOrders(createMockServiceRequest({ id: 'order-1', status: 'revoked' }));
    (getCancellationRecord as jest.Mock).mockResolvedValue({
      ...cancellationRecord,
      note: undefined,
    });
    renderTable(CANCEL_PRIVILEGE);

    await userEvent.click(
      within(
        await screen.findByTestId('order-1-cancellation-tooltip'),
      ).getByRole('button'),
    );
    const lines = Array.from(
      (await screen.findByTestId('order-1-cancellation-details')).children,
    ).map((line) => line.textContent);
    expect(lines.slice(0, 2)).toEqual([
      'ORDER_CANCELLATION_NOTE',
      'Duplicate order',
    ]);
    expect(lines).not.toContain('ordered twice');
  });

  it("keeps a cancelled order's own note when there is no cancellation record", async () => {
    mockOrders(
      createMockServiceRequest({
        id: 'order-1',
        status: 'revoked',
        note: [{ text: 'please prepare patient' }],
      }),
    );
    renderTable(CANCEL_PRIVILEGE);

    await screen.findByTestId('order-1-status');
    await waitFor(() => expect(getCancellationRecord).toHaveBeenCalled());
    expect(
      screen.queryByTestId('order-1-cancellation-tooltip'),
    ).not.toBeInTheDocument();
    expect(
      screen.getByTestId('order-1-test-name-test-id').querySelector('svg, i'),
    ).not.toBeNull();
  });

  it('shows no tooltip when a cancelled order has no cancellation record', async () => {
    mockOrders(createMockServiceRequest({ id: 'order-1', status: 'revoked' }));
    renderTable(CANCEL_PRIVILEGE);

    await screen.findByTestId('order-1-status');
    await waitFor(() =>
      expect(getCancellationRecord).toHaveBeenCalledWith('order-1'),
    );
    expect(
      screen.queryByTestId('order-1-cancellation-tooltip'),
    ).not.toBeInTheDocument();
  });

  it('looks up the cancellation record only for cancelled orders', async () => {
    mockOrders(
      createMockServiceRequest({ id: 'open-1' }),
      createMockServiceRequest({ id: 'order-1', status: 'revoked' }),
    );
    renderTable(CANCEL_PRIVILEGE);

    await screen.findByTestId('order-1-status');
    await waitFor(() =>
      expect(getCancellationRecord).toHaveBeenCalledWith('order-1'),
    );
    expect(getCancellationRecord).not.toHaveBeenCalledWith('open-1');
  });
});
