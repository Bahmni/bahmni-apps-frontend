import { BAHMNI_HOME_PATH, useTranslation } from '@bahmni/services';
import { SearchExtensionPage } from '@bahmni/widgets';
import { useMemo } from 'react';
import { usePatientDocumentsConfig } from '../../providers/patientDocumentsConfig';
import { EXTENSION_HANDLERS } from './constants';

const PatientDocumentsQueue = () => {
  const { t } = useTranslation();
  const { patientDocumentsConfig } = usePatientDocumentsConfig();

  const breadcrumbItems = useMemo(
    () => [
      {
        id: 'home',
        label: t('PATIENT_DOCUMENTS_BREADCRUMB_HOME'),
        href: BAHMNI_HOME_PATH,
      },
      {
        id: 'patient-documents',
        label: t('PATIENT_DOCUMENTS_BREADCRUMB_SEARCH'),
        isCurrentPage: true,
      },
    ],
    [t],
  );

  return (
    <SearchExtensionPage
      id="patient-documents-queue-page"
      extensions={patientDocumentsConfig?.extensions ?? []}
      handlers={EXTENSION_HANDLERS}
      breadcrumbItems={breadcrumbItems}
      tabListLabel={t('PATIENT_DOCUMENTS_QUEUE_TABS_LABEL')}
      sortByOrder
    />
  );
};

export default PatientDocumentsQueue;
