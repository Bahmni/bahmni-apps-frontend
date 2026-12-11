import {
  Loading,
  Icon,
  Header,
  ICON_SIZE,
  useSidebarNavigation,
  ActionAreaLayout,
} from '@bahmni/design-system';
import {
  useTranslation,
  BAHMNI_HOME_PATH,
  getConfig,
  generateId,
  getFormattedPatientById,
  capitalize,
  PATIENT_NOT_FOUND_ERROR_KEY,
  type ConsultationEventPayload,
  useSubscribeConsultationStart,
} from '@bahmni/services';
import {
  ProgramDetails,
  useNotification,
  useUserPrivilege,
  usePatientUUID,
  UserGlobalAction,
} from '@bahmni/widgets';
import { useQuery } from '@tanstack/react-query';
import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useSearchParams } from 'react-router';
import ConsultationPadContainer from '../components/consultationPadContainer';
import DashboardContainer from '../components/dashboardContainer/DashboardContainer';
import PatientHeader from '../components/patientHeader/PatientHeader';
import PatientSearch from '../components/patientSearch/PatientSearch';
import { BAHMNI_CLINICAL_PATH } from '../constants/app';
import { usePrintOptions } from '../hooks/usePrintOptions';
import { ClinicalAppProvider } from '../providers/ClinicalAppProvider';
import { useClinicalConfig } from '../providers/clinicalConfig';
import { useObservationFormsStore } from '../stores/observationFormsStore';
import {
  DASHBOARD_CONFIG_URL,
  CURRENT_DASHBOARD_SEARCH_PARAMS_KEY,
  EPISODE_UUID_SEARCH_PARAMS_KEY,
  PROGRAM_UUID_SEARCH_PARAMS_KEY,
} from './constant';
import { DashboardConfig } from './models';
import dashboardConfigSchema from './schema.json';
import styles from './styles/ConsultationPage.module.scss';
import {
  getDefaultDashboard,
  getSidebarItems,
  filterSectionsByPrivileges,
  isPatientNotFoundError,
} from './util';

const addSectionIds = (config: DashboardConfig): DashboardConfig => {
  if (!config?.sections?.length) return config;
  return {
    ...config,
    sections: config.sections.map((section) =>
      section.id ? section : { ...section, id: generateId() },
    ),
  };
};

/**
 * ConsultationPage
 *
 * Main clinical consultation interface that displays patient information and clinical dashboard.
 * Integrates clinical layout with patient details, sidebar navigation, and dashboard content.
 * Dynamically loads dashboard configuration and handles navigation between different sections.
 *
 * @returns React component with clinical consultation interface
 */
const ConsultationPage: React.FC = () => {
  const { t } = useTranslation();
  const { clinicalConfig, isLoading: clinicalConfigLoading } =
    useClinicalConfig();
  const { userPrivileges } = useUserPrivilege();
  const { addNotification } = useNotification();
  const [isActionAreaVisible, setIsActionAreaVisible] = useState(false);
  const [isActionAreaExpanded, setIsActionAreaExpanded] = useState(false);
  const [consultationPayload, setConsultationPayload] =
    useState<ConsultationEventPayload | null>(null);

  useSubscribeConsultationStart(
    useCallback((event) => {
      setConsultationPayload(event);
      setIsActionAreaVisible(true);
      setIsActionAreaExpanded(false);
    }, []),
  );
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchParams] = useSearchParams();

  const handleSearchOpen = useCallback(() => setIsSearchOpen(true), []);
  const handleSearchClose = useCallback(() => setIsSearchOpen(false), []);

  const globalActions = useMemo(
    () => [
      {
        id: 'search',
        label: t('GLOBAL_ACTION_SEARCH'),
        renderIcon: (
          <Icon id="search-icon" name="fa-search" size={ICON_SIZE.LG} />
        ),
        onClick: handleSearchOpen,
      },
    ],
    [handleSearchOpen, t],
  );
  const viewingForm = useObservationFormsStore((state) => state.viewingForm);

  const patientUUID = usePatientUUID();
  const {
    data: patient,
    error: patientError,
    isError: isPatientError,
    isPending: isPatientPending,
  } = useQuery({
    queryKey: ['patient', patientUUID],
    queryFn: () => getFormattedPatientById(patientUUID!),
    enabled: !!patientUUID,
  });

  // Every patient fetch failure must produce visible feedback. A 400/404 — and
  // a malformed UUID, which getPatientById rejects with the same key before it
  // reaches the network — means the patient is missing; anything else is an
  // unexpected failure we report generically. The key is derived from the
  // classification rather than from the error's shape, because the api client
  // rejects with a bare string for non-key errors and an `instanceof Error`
  // guard would silently skip the one message this feature guarantees.
  const patientErrorMessageKey = useMemo(() => {
    if (!isPatientError) return null;
    return isPatientNotFoundError(patientError)
      ? PATIENT_NOT_FOUND_ERROR_KEY
      : 'ERROR_FETCHING_PATIENT_DATA';
  }, [isPatientError, patientError]);

  // Only mount the patient-scoped content (patient header + dashboard widgets)
  // once the patient is confirmed to exist. Those widgets each fetch data for
  // the UUID as soon as they mount and raise their own error toasts, so
  // rendering them for a missing patient would spam "Bad Request"/"Server Error"
  // alongside the single "Patient not found" message. On failure the content
  // area renders `error-loading-patient` instead, so the reason is stated in the
  // page and not only in a toast that disappears. `patientUUID` is absent only
  // outside the consultation route, where content should render as before.
  const shouldRenderPatientContent = !patientUUID || !!patient;

  const breadcrumbItems = useMemo(
    () => [
      { id: 'home', label: t('HOME_LABEL'), href: BAHMNI_HOME_PATH },
      {
        id: 'clinical',
        label: t('CLINICAL_LABEL'),
        href: BAHMNI_CLINICAL_PATH,
      },
      {
        id: 'current',
        label: patient?.fullName
          ? capitalize(patient.fullName)
          : t('CURRENT_PATIENT'),
        isCurrentPage: true,
      },
    ],
    [patient?.fullName, t],
  );

  const episodeUuids = useMemo(() => {
    const episodeUuid = searchParams.get(EPISODE_UUID_SEARCH_PARAMS_KEY);
    if (!episodeUuid) return [];
    return episodeUuid
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean);
  }, [searchParams]);

  const currentDashboardParam = searchParams.get(
    CURRENT_DASHBOARD_SEARCH_PARAMS_KEY,
  );

  const currentDashboard = useMemo(() => {
    if (!clinicalConfig) return null;

    if (!currentDashboardParam) {
      return getDefaultDashboard(clinicalConfig.dashboards || []);
    }

    return clinicalConfig.dashboards?.find(
      (dashboard) => dashboard.name === currentDashboardParam,
    );
  }, [clinicalConfig, currentDashboardParam]);

  const dashboardURL = currentDashboard?.url ?? null;

  const {
    data: dashboardConfig,
    isLoading: isDashboardConfigLoading,
    error: dashboardConfigError,
  } = useQuery({
    queryKey: ['dashboardConfig', dashboardURL],
    queryFn: () =>
      getConfig<DashboardConfig>(
        DASHBOARD_CONFIG_URL(dashboardURL),
        dashboardConfigSchema,
      ),
    select: addSectionIds,
    enabled: !!dashboardURL,
  });

  useEffect(() => {
    if (dashboardConfigError) {
      addNotification({
        title: t('ERROR_LOADING_DASHBOARD_CONFIG'),
        message: t(dashboardConfigError.message),
        type: 'error',
      });
    }
  }, [dashboardConfigError]);

  useEffect(() => {
    if (!patientErrorMessageKey) return;
    addNotification({
      title: t('ERROR_DEFAULT_TITLE'),
      message: t(patientErrorMessageKey),
      type: 'error',
    });
  }, [patientErrorMessageKey, addNotification, t]);

  const filteredDashboardConfig = useMemo(() => {
    if (!dashboardConfig || !userPrivileges) return null;
    return {
      ...dashboardConfig,
      sections: filterSectionsByPrivileges(dashboardConfig.sections),
    };
  }, [dashboardConfig, userPrivileges]);

  const { printOptions: filteredPrintOptions, isLoading: isPrintLoading } =
    usePrintOptions({
      printOptions: currentDashboard?.printOptions,
      userPrivileges,
      patient,
      patientUUID,
      programUUID: searchParams.get(PROGRAM_UUID_SEARCH_PARAMS_KEY),
      programFields: clinicalConfig?.contextInformation?.program?.fields,
    });

  const { pinnedSection, normalSections } = useMemo(() => {
    const sections = filteredDashboardConfig?.sections ?? [];
    return {
      pinnedSection: sections.find((s) => s.pinned),
      normalSections: sections.filter((s) => !s.pinned),
    };
  }, [filteredDashboardConfig]);

  const sidebarItems = useMemo(() => {
    if (!filteredDashboardConfig) return [];
    return getSidebarItems({ sections: normalSections }, t);
  }, [filteredDashboardConfig, normalSections, t]);

  const [scrollTrigger, setScrollTrigger] = useState(0);
  const { activeItemId, handleItemClick: originalHandleItemClick } =
    useSidebarNavigation(sidebarItems);

  const handleItemClick = useCallback(
    (id: string) => {
      originalHandleItemClick(id);
      setScrollTrigger((v) => v + 1);
    },
    [originalHandleItemClick],
  );

  if (clinicalConfigLoading) {
    return (
      <Loading
        id="loading-clinical-config"
        description={t('LOADING_CLINICAL_CONFIG')}
        role="status"
      />
    );
  }
  if (!userPrivileges) {
    return <Loading description={t('LOADING_USER_PRIVILEGES')} role="status" />;
  }
  if (!currentDashboard) {
    const errorMessage = currentDashboardParam
      ? t('ERROR_DASHBOARD_NOT_CONFIGURED', {
          dashboardName: currentDashboardParam,
        })
      : t('ERROR_NO_DEFAULT_DASHBOARD');

    addNotification({
      title: t('ERROR_DEFAULT_TITLE'),
      message: errorMessage,
      type: 'error',
    });
    return (
      <div
        id="error-no-default-dashboard"
        data-testid="error-no-default-dashboard-test-id"
      />
    );
  }

  if (isDashboardConfigLoading) {
    return (
      <Loading
        id="loading-dashboard-config"
        data-testid="loading-dashboard-config-test-id"
        description={t('LOADING_DASHBOARD_CONFIG')}
        role="status"
      />
    );
  }
  if (dashboardConfigError || !filteredDashboardConfig) {
    return (
      <div
        id="error-loading-dashboard-config"
        data-testid="error-loading-dashboard-config-test-id"
      >
        {t('ERROR_LOADING_DASHBOARD_CONFIG')}
      </div>
    );
  }

  const renderContextInformation = () => {
    const programUUID = searchParams.get(PROGRAM_UUID_SEARCH_PARAMS_KEY);
    if (programUUID && clinicalConfig.contextInformation?.program)
      return (
        <ProgramDetails
          programUUID={programUUID}
          config={{
            fields: clinicalConfig.contextInformation?.program?.fields ?? [],
            actions: clinicalConfig.contextInformation?.program?.actions ?? [],
          }}
        />
      );
    return null;
  };

  return (
    <ClinicalAppProvider episodeUuids={episodeUuids} patientId={patientUUID}>
      {/* Rendered outside ActionAreaLayout: uses position:fixed to overlay the header area.
          Placed here (inside ClinicalAppProvider) so it has access to clinical context. */}
      <PatientSearch isOpen={isSearchOpen} onClose={handleSearchClose} />
      <ActionAreaLayout
        headerWSideNav={
          <Header
            breadcrumbItems={breadcrumbItems}
            globalActions={globalActions}
            userMenu={<UserGlobalAction />}
            sideNavItems={isActionAreaExpanded ? [] : sidebarItems}
            activeSideNavItemId={activeItemId}
            onSideNavItemClick={handleItemClick}
            isRail={isActionAreaVisible}
          />
        }
        mainDisplay={
          <Suspense
            data-testid="suspense-dashboard-container-test-id"
            fallback={
              <Loading
                id="loading-dashboard-content"
                data-testid="loading-dashboard-content-test-id"
                description={t('LOADING_DASHBOARD_CONTENT')}
                role="status"
              />
            }
          >
            {patientUUID && isPatientPending && (
              <Loading
                id="loading-patient"
                data-testid="loading-patient-test-id"
                description={t('LOADING_PATIENT_DATA')}
                role="status"
              />
            )}
            {patientErrorMessageKey && (
              <div
                id="error-loading-patient"
                data-testid="error-loading-patient-test-id"
                role="alert"
              >
                {t(patientErrorMessageKey)}
              </div>
            )}
            {shouldRenderPatientContent && (
              <>
                <div
                  id="section-sticky-header"
                  data-testid="section-sticky-header-test-id"
                  role="region"
                  aria-label={t('PATIENT_HEADER_SECTION')}
                  className={styles.stickySection}
                >
                  <PatientHeader
                    isActionAreaVisible={isActionAreaVisible}
                    printOptions={filteredPrintOptions}
                    isPrintOptionsLoading={isPrintLoading}
                  />
                  {renderContextInformation()}
                  {pinnedSection && (
                    <DashboardContainer sections={[pinnedSection]} />
                  )}
                </div>
                <DashboardContainer
                  sections={normalSections}
                  activeItemId={activeItemId}
                  scrollTrigger={scrollTrigger}
                />
              </>
            )}
          </Suspense>
        }
        isActionAreaVisible={isActionAreaVisible}
        isActionAreaExpanded={isActionAreaExpanded}
        layoutVariant={viewingForm ? 'extended' : 'default'}
        actionArea={
          consultationPayload && (
            <ConsultationPadContainer
              encounterSessionStartContext={consultationPayload}
              onClose={() => {
                setIsActionAreaVisible((prev) => !prev);
                setIsActionAreaExpanded(false);
              }}
              isActionAreaExpanded={isActionAreaExpanded}
              onToggleActionAreaExpand={() =>
                setIsActionAreaExpanded((prev) => !prev)
              }
            />
          )
        }
      />
    </ClinicalAppProvider>
  );
};

export default ConsultationPage;
