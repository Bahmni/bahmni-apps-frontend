import {
  Column,
  DatePicker,
  DatePickerInput,
  Grid,
  InlineNotification,
} from '@bahmni/design-system';
import {
  get,
  getConfig,
  fetchMedicationOrdersMetadata,
  useTranslation,
  type ConsultationEventPayload,
} from '@bahmni/services';
import { useNotification } from '@bahmni/widgets';
import { useQuery } from '@tanstack/react-query';
import React, { useEffect, useMemo, useRef } from 'react';

import {
  MedicationConfig,
  MedicationJSONConfig,
} from '../../../models/medicationConfig';
import type { InputControl as ClinicalInputControlConfig } from '../../../providers/clinicalConfig/models';
import { fetchStopReasons } from '../../../services/cancelOrderService';
import { useCancelOrderStore } from '../../../stores/cancelOrderStore';
import { MEDICATIONS_CONFIG_URL } from '../medicationRequest/constants';
import medicationConfigSchema from '../medicationRequest/schema.json';
import StopReasonAndNote from './StopReasonAndNote';
import styles from './styles/CancelOrder.module.scss';
import {
  buildServiceRequestDetails,
  getCancelOrderWarnings,
  getOrderToCancel,
  resolveStopReasons,
} from './utils';

interface CancelOrderProps {
  encounterSessionStartContext?: ConsultationEventPayload;
  inputControlConfig?: ClinicalInputControlConfig;
}

const CancelOrder: React.FC<CancelOrderProps> = React.memo(
  ({ encounterSessionStartContext, inputControlConfig }) => {
    const { t } = useTranslation();
    const { addNotification } = useNotification();
    const order = getOrderToCancel(encounterSessionStartContext);
    const isServiceRequest = order?.resourceType === 'ServiceRequest';
    const controlType = inputControlConfig?.type ?? 'stopMedications';

    const {
      stopDate,
      errors,
      fieldConfig,
      setStopDate,
      setOrderToCancel,
      setFieldConfig,
      setInputControlKey,
    } = useCancelOrderStore();

    // Stable ref for the DatePicker `value` prop — prevents the controlled-value cycle
    // where Carbon calls fp.setDate(value) on every Zustand update and clears the input
    // when the user re-selects the same date that is already in the store.
    const initialStopDateRef = useRef(stopDate);
    const prevOrderIdRef = useRef<string | undefined>(order?.id);
    // Update synchronously during render so the DatePicker re-initialises to today
    // whenever a different medication is being stopped.
    if (prevOrderIdRef.current !== order?.id) {
      prevOrderIdRef.current = order?.id;
      initialStopDateRef.current = stopDate;
    }

    const { data: medicationConfig } = useQuery({
      queryKey: ['medicationConfig'],
      staleTime: 0,
      enabled: !isServiceRequest,
      queryFn: async () => {
        const [jsonConfig, metadata] = await Promise.all([
          getConfig<MedicationJSONConfig>(
            MEDICATIONS_CONFIG_URL,
            medicationConfigSchema,
          ),
          fetchMedicationOrdersMetadata(),
        ]);
        return { ...metadata, ...jsonConfig } as MedicationConfig;
      },
    });

    const conceptSetUuid =
      encounterSessionStartContext?.context?.stoppedOrderReasonConceptSet ??
      (inputControlConfig?.metadata?.stoppedOrderReasonConceptSet as
        | string
        | undefined);

    const { data: conceptStopReasons } = useQuery({
      queryKey: ['stopReasons', conceptSetUuid],
      queryFn: () => fetchStopReasons(conceptSetUuid!),
      enabled: !!conceptSetUuid,
    });

    const isStopReasonConfigMissing = isServiceRequest && !conceptSetUuid;
    useEffect(() => {
      if (isStopReasonConfigMissing) {
        addNotification({
          title: t('ERROR_DEFAULT_TITLE'),
          message: t('CANCEL_ORDER_REASON_CONFIG_MISSING_ERROR'),
          type: 'error',
          timeout: 5000,
        });
      }
    }, [isStopReasonConfigMissing, addNotification, t]);

    const { data: warnings } = useQuery({
      queryKey: ['cancelOrderWarnings', order?.id],
      queryFn: () => getCancelOrderWarnings(order!.id!),
      enabled: isServiceRequest && !!order?.id,
    });

    useEffect(() => {
      if (order) {
        setOrderToCancel(order);
      }
    }, [order, setOrderToCancel]);

    useEffect(() => {
      setInputControlKey(controlType);
    }, [controlType, setInputControlKey]);

    useEffect(() => {
      if (medicationConfig?.stopMedicationFields) {
        setFieldConfig(medicationConfig.stopMedicationFields);
      }
    }, [medicationConfig?.stopMedicationFields, setFieldConfig]);

    const { data: orderDates } = useQuery({
      queryKey: ['orderDates', order?.id],
      queryFn: () =>
        get<{ effectiveStartDate: string; effectiveStopDate: string }>(
          `/openmrs/ws/rest/v1/order/${order!.id}?v=custom:(effectiveStartDate,effectiveStopDate)`,
        ),
      enabled: !!order?.id && !isServiceRequest,
    });

    const isScheduled = !isServiceRequest && order?.status === 'on-hold';
    const minStopDate = useMemo(() => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (isScheduled || !orderDates?.effectiveStartDate) return today;
      return new Date(orderDates.effectiveStartDate);
    }, [isScheduled, orderDates?.effectiveStartDate]);
    const maxStopDate = useMemo(() => {
      const today = new Date();
      today.setHours(23, 59, 59, 999);
      return today;
    }, []);

    if (!order) {
      return null;
    }

    const itemName =
      order.resourceType === 'ServiceRequest'
        ? (order.code?.text ?? '')
        : (order.medicationReference?.display ?? '');

    const reasons = resolveStopReasons(
      conceptStopReasons,
      isServiceRequest,
      medicationConfig?.stopReasons,
    );

    const isStopDateVisible =
      controlType === 'stopMedications' &&
      fieldConfig.stopDate?.isVisible !== false;

    const hasLinkedOrders = Boolean(warnings?.hasLinkedOrders);
    const hasTaskInitiated = Boolean(warnings?.hasTaskInitiated);

    const orderDetails =
      order.resourceType === 'ServiceRequest'
        ? buildServiceRequestDetails(order, t)
        : '';

    return (
      <div data-testid="cancel-order-form-tile">
        <Grid condensed={false}>
          <Column sm={4} md={8} lg={16} className={styles.orderColumn}>
            <div className={styles.orderCard}>
              <p className={styles.orderName}>{itemName}</p>
              {orderDetails && (
                <p
                  className={styles.orderDetails}
                  data-testid="cancel-order-details"
                >
                  {orderDetails}
                </p>
              )}
            </div>
          </Column>

          {(hasLinkedOrders || hasTaskInitiated) && (
            <Column sm={4} md={8} lg={16} className={styles.warningColumn}>
              {hasLinkedOrders && (
                <InlineNotification
                  testId="cancel-order-warning-linked-orders"
                  className={styles.warning}
                  kind="warning"
                  lowContrast
                  hideCloseButton
                  title={t('CANCEL_ORDER_LINKED_ORDERS_TITLE')}
                  subtitle={t('CANCEL_ORDER_LINKED_ORDERS_MESSAGE')}
                />
              )}
              {hasTaskInitiated && (
                <InlineNotification
                  testId="cancel-order-warning-task-initiated"
                  className={styles.warning}
                  kind="warning"
                  lowContrast
                  hideCloseButton
                  title={t('CANCEL_ORDER_TASK_INITIATED_TITLE')}
                  subtitle={t('CANCEL_ORDER_TASK_INITIATED_MESSAGE')}
                />
              )}
            </Column>
          )}

          {isStopDateVisible && (
            <Column sm={2} md={4} lg={8} className={styles.column}>
              <DatePicker
                key={orderDates?.effectiveStartDate ?? 'pending'}
                datePickerType="single"
                data-testid="cancel-order-date-picker"
                value={initialStopDateRef.current}
                minDate={minStopDate}
                maxDate={maxStopDate}
                onChange={(dates: Date[]) => {
                  if (dates.length > 0) {
                    setStopDate(dates[0]);
                  }
                }}
              >
                <DatePickerInput
                  id="cancel-order-date"
                  data-testid="cancel-order-date-input"
                  labelText={t('CANCEL_ORDER_DATE_LABEL')}
                  placeholder="dd/mm/yyyy"
                  size="sm"
                  invalid={!!errors.stopDate}
                  invalidText={t(errors.stopDate ?? '')}
                />
              </DatePicker>
            </Column>
          )}

          <StopReasonAndNote reasons={reasons} />
        </Grid>
      </div>
    );
  },
);

CancelOrder.displayName = 'CancelOrder';

export default CancelOrder;
