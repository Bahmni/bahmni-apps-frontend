import { BaseLayout, CodeSnippetSkeleton, Header } from '@bahmni/design-system';
import {
  BAHMNI_HOME_PATH,
  useTranslation,
  filterExtensionsByPrivileges,
  groupExtensionsByPoint,
  type SearchExtension,
} from '@bahmni/services';
import { useUserPrivilege, UserGlobalAction } from '@bahmni/widgets';
import { Suspense, useMemo } from 'react';
import { usePatientDocumentsConfig } from '../../providers/patientDocumentsConfig';
import { EXTENSION_HANDLERS } from './constants';
import styles from './styles/index.module.scss';

const byOrder = (a: SearchExtension, b: SearchExtension) =>
  (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER);

const PatientDocumentsQueue = () => {
  const { t } = useTranslation();
  const { patientDocumentsConfig } = usePatientDocumentsConfig();
  const { userPrivileges } = useUserPrivilege();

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

  const extensionsByPoint = useMemo(
    () => groupExtensionsByPoint(patientDocumentsConfig?.extensions ?? []),
    [patientDocumentsConfig],
  );

  const visibleHandlers = useMemo(
    () =>
      Array.from(extensionsByPoint.entries())
        .map(([pointId, extensions]) => ({
          pointId,
          Handler: EXTENSION_HANDLERS[pointId],
          filtered: filterExtensionsByPrivileges(extensions, userPrivileges)
            .filter(
              (e): e is SearchExtension =>
                !!e.extensionParams && 'searchHandler' in e.extensionParams,
            )
            .sort(byOrder),
        }))
        .filter(({ Handler, filtered }) => !!Handler && filtered.length > 0),
    [extensionsByPoint, userPrivileges],
  );

  return (
    <BaseLayout
      header={
        <Header
          breadcrumbItems={breadcrumbItems}
          userMenu={<UserGlobalAction />}
        />
      }
      main={
        <div
          id="patient-documents-queue-page"
          data-testid="patient-documents-queue-page-test-id"
          aria-label="Patient Documents Queue Page"
          className={styles.page}
        >
          {visibleHandlers.length > 0 ? (
            visibleHandlers.map(({ pointId, Handler, filtered }) => (
              <div
                key={pointId}
                id={pointId}
                data-testid={`${pointId}-test-id`}
              >
                <Suspense
                  fallback={
                    <CodeSnippetSkeleton
                      type="multi"
                      className={styles.loading}
                    />
                  }
                >
                  <Handler extensions={filtered} />
                </Suspense>
              </div>
            ))
          ) : (
            <p
              id="no-extensions-configured"
              data-testid="no-extensions-configured-test-id"
              aria-label="No extensions configured"
              className={styles.message}
            >
              {t('NO_EXTENSIONS_CONFIGURED')}
            </p>
          )}
        </div>
      }
    />
  );
};

export default PatientDocumentsQueue;
