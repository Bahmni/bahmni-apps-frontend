import { BAHMNI_HOME_PATH, useTranslation } from '@bahmni/services';
import { SearchExtensionPage } from '@bahmni/widgets';
import { useMemo } from 'react';
import { useClinicalConfig } from '../../providers/clinicalConfig';
import { EXTENSION_HANDLERS } from './constants';

const ClinicalList = () => {
  const { t } = useTranslation();
  const { clinicalConfig } = useClinicalConfig();

  const breadcrumbItems = useMemo(
    () => [
      { id: 'home', label: t('HOME_LABEL'), href: BAHMNI_HOME_PATH },
      { id: 'clinical', label: t('CLINICAL_LABEL'), isCurrentPage: true },
    ],
    [t],
  );

  return (
    <SearchExtensionPage
      id="clinical-list-page"
      ariaLabel="Clinical List Page"
      extensions={clinicalConfig?.extensions ?? []}
      handlers={EXTENSION_HANDLERS}
      breadcrumbItems={breadcrumbItems}
      tabListLabel="Search Extensions"
      sortByOrder
    />
  );
};

export default ClinicalList;
