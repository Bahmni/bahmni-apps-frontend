import { Button, Header } from '@bahmni/design-system';
import { BAHMNI_HOME_PATH, useTranslation } from '@bahmni/services';
import { SearchExtensionPage } from '@bahmni/widgets';
import { useMemo } from 'react';
import { useNavigate } from 'react-router';
import { RegistrationUserMenu } from '../../components/common/RegistrationUserMenu';
import { useRegistrationConfig } from '../../providers/registrationConfig';
import { EXTENSION_HANDLERS } from './constants';
import styles from './styles/index.module.scss';

const RegistrationList = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { registrationConfig } = useRegistrationConfig();

  const breadcrumbItems = useMemo(
    () => [
      { id: 'home', label: t('HOME_LABEL'), href: BAHMNI_HOME_PATH },
      {
        id: 'registration',
        label: t('REGISTRATION_LABEL'),
        isCurrentPage: true,
      },
    ],
    [t],
  );

  const handleCreateNewPatient = () => {
    navigate('/registration/patient/new');
  };

  return (
    <SearchExtensionPage
      id="registration-list-page"
      ariaLabel="Registration List Page"
      extensions={registrationConfig?.extensions ?? []}
      handlers={EXTENSION_HANDLERS}
      breadcrumbItems={breadcrumbItems}
      tabListLabel="Search Extensions"
      header={
        <div
          id="registration-list-page-header"
          data-testid="registration-list-page-header-test-id"
          aria-label="Registration List Page Header"
        >
          <Header
            breadcrumbItems={breadcrumbItems}
            globalFeatures={[
              <Button
                key="create-new-patient"
                onClick={handleCreateNewPatient}
                size="md"
                className={styles.headerButton}
                data-testid="create-new-patient-button"
              >
                {t('CREATE_PATIENT_BUTTON_TEXT')}
              </Button>,
            ]}
            userMenu={<RegistrationUserMenu />}
          />
        </div>
      }
    />
  );
};

export default RegistrationList;
