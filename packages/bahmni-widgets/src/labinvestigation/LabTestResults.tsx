import { SortableDataTable } from '@bahmni/design-system';
import { useTranslation, getDiagnosticReportBundle } from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';
import React, { useMemo } from 'react';
import {
  ServiceRequestStatus,
  STATUS_TRANSLATION_MAP,
} from '../genericServiceRequest/models';
import { FormattedLabInvestigations } from './models';
import styles from './styles/LabInvestigation.module.scss';
import { mapDiagnosticReportBundleToTestResults } from './utils';

interface LabTestResultsProps {
  test: FormattedLabInvestigations;
}

const LabTestResults: React.FC<LabTestResultsProps> = ({ test }) => {
  const { t } = useTranslation();

  const isCancelled = test.status === ServiceRequestStatus.Revoked;
  const reportIds = test.reportIds ?? [];
  const hasProcessedReport = reportIds.length > 0;

  const {
    data: diagnosticReportBundles,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ['diagnosticReportBundles', reportIds],
    queryFn: () =>
      Promise.all(
        reportIds.map((reportId) => getDiagnosticReportBundle(reportId)),
      ),
    enabled: hasProcessedReport,
  });

  const tableRows = useMemo(() => {
    const results = (diagnosticReportBundles ?? []).flatMap(
      (bundle) => mapDiagnosticReportBundleToTestResults(bundle, t) ?? [],
    );
    return results.map((result, index) => ({
      id: `${test.id}-${index}`,
      testName: result.TestName,
      value: result.value,
      unit: result.unit,
      referenceRange: result.referenceRange,
      reportedOn: result.reportedOn,
      status: result.status,
      interpretation: result.interpretation,
    }));
  }, [diagnosticReportBundles, t, test.id]);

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

  if (!hasProcessedReport) {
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

export default LabTestResults;
