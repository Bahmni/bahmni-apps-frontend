import {
  Tag,
  TooltipIcon,
  SortableDataTable,
  Link,
  Modal,
} from '@bahmni/design-system';
import {
  useTranslation,
  getDiagnosticReportBundle,
  formatDateTime,
} from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import {
  ServiceRequestStatus,
  STATUS_TRANSLATION_MAP,
} from '../genericServiceRequest/models';
import type { CancellationDetails } from '../utils/models';
import AttachmentViewer from './AttachmentViewer';
import { FormattedLabInvestigations, LabInvestigationPriority } from './models';
import styles from './styles/LabInvestigation.module.scss';
import { mapDiagnosticReportBundleToTestResults } from './utils';

interface LabInvestigationItemProps {
  test: FormattedLabInvestigations;
  cancellationDetails?: CancellationDetails;
  isOpen: boolean;
  hasProcessedReport: boolean;
}
const LabInvestigationItem: React.FC<LabInvestigationItemProps> = ({
  test,
  cancellationDetails,
  isOpen,
  hasProcessedReport,
}) => {
  const { t } = useTranslation();
  const [isAttachmentsModalOpen, setIsAttachmentsModalOpen] = useState(false);

  const isCancelled = test.status === ServiceRequestStatus.Revoked;
  const reportIds = test.reportIds ?? [];
  const {
    data: diagnosticReportBundles,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ['diagnosticReportBundles', reportIds],
    queryFn: async () => {
      const bundles = await Promise.all(
        reportIds.map((reportId) => getDiagnosticReportBundle(reportId)),
      );
      return bundles;
    },
    enabled: isOpen && hasProcessedReport && reportIds.length > 0,
  });

  const testResults = useMemo(() => {
    if (!diagnosticReportBundles || diagnosticReportBundles.length === 0) {
      return undefined;
    }
    const allResults = diagnosticReportBundles.flatMap(
      (bundle) => mapDiagnosticReportBundleToTestResults(bundle, t) ?? [],
    );
    return allResults;
  }, [diagnosticReportBundles, t]);

  const hasResults = Array.isArray(testResults) && testResults.length > 0;

  const tableRows = useMemo(() => {
    if (!hasResults || !testResults) return [];
    return testResults.map((result, index) => ({
      id: `${test.id}-${index}`,
      testName: result.TestName,
      value: result.value,
      unit: result.unit,
      referenceRange: result.referenceRange,
      reportedOn: result.reportedOn,
      status: result.status,
      interpretation: result.interpretation,
    }));
  }, [hasResults, testResults, test.id]);

  const tableHeaders = useMemo(
    () => [
      { key: 'testName', header: t('LAB_TEST_NAME') },
      { key: 'result', header: t('LAB_TEST_RESULT') },
      { key: 'referenceRange', header: t('LAB_TEST_REFERENCE_RANGE') },
      { key: 'reportedOn', header: t('LAB_TEST_REPORTED_ON') },
    ],
    [t],
  );

  const renderCell = (row: (typeof tableRows)[0], cellId: string) => {
    const isAbnormal = row.interpretation === 'A';

    switch (cellId) {
      case 'testName':
        return <span className={styles.testName}>{row.testName ?? '--'}</span>;
      case 'result':
        return row.value ? (
          <div className={isAbnormal ? styles.abnormalResult : styles.result}>
            <span>{row.value}</span>
            {row.unit && <span> {row.unit}</span>}
          </div>
        ) : (
          '--'
        );
      case 'referenceRange':
        return row.referenceRange ?? '--';
      case 'reportedOn':
        return row.reportedOn ?? '--';
      default:
        return undefined;
    }
  };

  const renderTestResults = () => {
    if (!isOpen) return null;

    if (!hasProcessedReport) {
      // A cancelled order will not get results, so say so instead of "Results Pending".
      return (
        <div className={styles.testResultsPending}>
          {isCancelled
            ? t(STATUS_TRANSLATION_MAP[ServiceRequestStatus.Revoked])
            : t('LAB_TEST_RESULTS_PENDING') + ' ....'}
        </div>
      );
    }

    return (
      <SortableDataTable
        headers={tableHeaders}
        rows={tableRows}
        loading={isLoading}
        errorStateMessage={isError ? t('LAB_TEST_ERROR_LOADING') : undefined}
        ariaLabel={`${test.testName} results`}
        dataTestId={`lab-test-results-table-${test.testName}`}
        renderCell={renderCell}
        className={styles.labTestResultsTable}
      />
    );
  };

  const renderCancellationTooltip = () => {
    if (!isCancelled || !cancellationDetails) return null;

    const cancelledOn =
      cancellationDetails.cancelledOn &&
      formatDateTime(cancellationDetails.cancelledOn, t).formattedResult;
    const cancelledOnBy = [
      cancelledOn,
      cancellationDetails.cancelledBy &&
        `${t('ORDER_CANCELLED_BY')} ${cancellationDetails.cancelledBy}`,
    ]
      .filter(Boolean)
      .join(' ');

    const orderNote =
      test.note !== cancellationDetails.note ? test.note : undefined;
    const reasonAndNote = [
      cancellationDetails.reason,
      cancellationDetails.note,
    ].filter(Boolean);
    if (reasonAndNote.length === 0 && !cancelledOnBy) return null;

    return (
      <TooltipIcon
        iconName="fa-file-lines"
        content={
          <span
            className={styles.cancellationDetails}
            data-testid={`${test.id}-cancellation-details`}
          >
            {orderNote && (
              <span className={styles.cancellationOrderNote}>{orderNote}</span>
            )}
            <span>{t('ORDER_CANCELLATION_NOTE')}</span>
            {reasonAndNote.map((line) => (
              <span key={line}>{line}</span>
            ))}
            {cancelledOnBy && (
              <span className={styles.cancellationFooter}>{cancelledOnBy}</span>
            )}
          </span>
        }
        ariaLabel={t('ORDER_CANCELLATION_NOTE')}
        testId={`${test.id}-cancellation-tooltip`}
      />
    );
  };

  const hasAttachments = test.attachments && test.attachments.length > 0;

  const viewAttachmentText =
    test.attachments &&
    t('LAB_TEST_VIEW_ATTACHMENT', { count: test.attachments.length });

  return (
    <div className={styles.labTest}>
      <div className={styles.labTestHeader}>
        <div className={styles.labTestInfo}>
          <span>{test.testName}</span>
          {test.testType === 'Panel' && (
            <span className={styles.testDetails}>
              {t(`LAB_TEST_${test.testType.toUpperCase()}`)}
            </span>
          )}
          {hasAttachments && (
            <Link
              onClick={() => setIsAttachmentsModalOpen(true)}
              className={styles.viewAttachmentsLink}
            >
              {viewAttachmentText}
            </Link>
          )}
          {renderCancellationTooltip() ??
            (test.note && (
              <TooltipIcon
                iconName="fa-file-lines"
                content={test.note}
                ariaLabel={test.note}
              />
            ))}
          {test.priority === LabInvestigationPriority.stat && (
            <Tag type="red" data-testid={`lab-test-priority-${test.priority}`}>
              {t(`LAB_TEST_${test.priority.toUpperCase()}`)}
            </Tag>
          )}
        </div>
        <span className={styles.testDetails}>
          {t('LAB_TEST_ORDERED_BY')}: {test.orderedBy}
        </span>
      </div>
      {renderTestResults()}

      {hasAttachments && isAttachmentsModalOpen && (
        <Modal
          open={isAttachmentsModalOpen}
          onRequestClose={() => setIsAttachmentsModalOpen(false)}
          passiveModal
          modalHeading={viewAttachmentText}
          testId="attachments-modal"
          size="lg"
          id="modalIdForActionAreaLayout"
          portalId={'main-display-area'}
        >
          <Modal.Body>
            <div className={styles.attachmentsContainer}>
              {test.attachments.map((attachment, index) => (
                <AttachmentViewer
                  key={attachment.id || index}
                  attachment={attachment}
                  index={index + 1}
                  totalCount={test.attachments!.length}
                />
              ))}
            </div>
          </Modal.Body>
        </Modal>
      )}
    </div>
  );
};

export default LabInvestigationItem;
