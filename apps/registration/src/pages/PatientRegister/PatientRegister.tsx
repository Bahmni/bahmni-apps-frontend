import { Button, Tile, BaseLayout, Header } from '@bahmni/design-system';
import {
  BAHMNI_HOME_PATH,
  useTranslation,
  AUDIT_LOG_EVENT_DETAILS,
  AuditEventType,
  dispatchAuditEvent,
  hasPrivilege,
} from '@bahmni/services';
import {
  useNotification,
  useUserPrivilege,
  DocumentPrintButton,
  type PrintOption,
} from '@bahmni/widgets';
import { usePatientPhoto } from '@bahmni/widgets';
import type { Patient } from 'fhir/r4';
import { useCallback, useRef, useState, useEffect, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router';
import { RegistrationUserMenu } from '../../components/common/RegistrationUserMenu';
import { DuplicatePatientFrame } from '../../components/duplicatePatientFrame';
import { AdditionalIdentifiersRef } from '../../components/forms/additionalIdentifiers/AdditionalIdentifiers';
import { AdditionalInfoRef } from '../../components/forms/additionalInfo/AdditionalInfo';
import { AddressInfoRef } from '../../components/forms/addressInfo/AddressInfo';
import { ContactInfoRef } from '../../components/forms/contactInfo/ContactInfo';
import { PatientRelationshipsRef } from '../../components/forms/patientRelationships/PatientRelationships';
import Profile, { ProfileRef } from '../../components/forms/profile/Profile';
import { RegistrationActions } from '../../components/registrationActions/RegistrationActions';
import { BAHMNI_REGISTRATION_SEARCH, getPatientUrl } from '../../constants/app';

import { useAdditionalIdentifiers } from '../../hooks/useAdditionalIdentifiers';
import { useCreatePatient } from '../../hooks/useCreatePatient';
import { useDuplicateCheck } from '../../hooks/useDuplicateCheck';
import { usePatientDetails } from '../../hooks/usePatientDetails';
import { useRelationshipValidation } from '../../hooks/useRelationshipValidation';
import { useUpdatePatient } from '../../hooks/useUpdatePatient';
import { useRegistrationConfig } from '../../providers/registrationConfig';
import { getBlocksForSection } from '../../providers/registrationConfig/blocks';
import { RegistrationFormSection } from '../../providers/registrationConfig/models';
import { withSavedIdentifiers } from '../../utils/duplicatePatientView';
import { DuplicateCheckFailedError } from '../../utils/duplicatesFoundError';
import { FormControlRefs, FormControlData, FormControlGuards } from './models';
import { validateAllSections, collectFormData } from './patientFormService';
import PatientRegisterSection from './PatientRegisterSection';
import styles from './styles/index.module.scss';

const PatientRegister = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { addNotification } = useNotification();
  const { patientUuid: patientUuidFromUrl } = useParams<{
    patientUuid: string;
  }>();

  // Tracks a patient saved during this session, i.e. the /patient/new flow before
  // its redirect lands. On /patient/:patientUuid the URL is authoritative and wins,
  // so navigating between patients can never render the previous patient's uuid —
  // not even for the render before effects flush.
  const [savedPatientUuid, setSavedPatientUuid] = useState<string | null>(null);
  const patientUuid = patientUuidFromUrl ?? savedPatientUuid;

  const { shouldShowAdditionalIdentifiers } = useAdditionalIdentifiers();
  const { relationshipTypes } = useRelationshipValidation();
  const { registrationConfig } = useRegistrationConfig();
  const { userPrivileges, isLoading: privilegesLoading } = useUserPrivilege();

  const filteredPrintOptions = useMemo<PrintOption[]>(() => {
    if (privilegesLoading || !registrationConfig?.printOptions) return [];
    // An option without `privileges` is unrestricted, so it must stay visible
    // even when the user has no privileges at all (mirrors useFilteredExtensions).
    return registrationConfig.printOptions.filter(
      (option) =>
        !option.privileges?.length ||
        hasPrivilege(userPrivileges, option.privileges),
    );
  }, [registrationConfig, userPrivileges, privilegesLoading]);

  const patientProfileRef = useRef<ProfileRef>(null);
  const patientAddressRef = useRef<AddressInfoRef>(null);
  const patientContactRef = useRef<ContactInfoRef>(null);
  const patientAdditionalRef = useRef<AdditionalInfoRef>(null);
  const patientRelationshipsRef = useRef<PatientRelationshipsRef>(null);
  const patientAdditionalIdentifiersRef =
    useRef<AdditionalIdentifiersRef>(null);

  const {
    patientDetails,
    profileInitialData,
    personAttributesInitialData,
    addressInitialData,
    additionalIdentifiersInitialData,
    initialDobEstimated,
    relationshipsInitialData,
    metadata: initialMetadata,
  } = usePatientDetails({
    patientUuid: patientUuidFromUrl,
  });

  const [metadata, setMetadata] = useState<typeof initialMetadata | undefined>(
    initialMetadata,
  );

  const photoUrl = patientDetails?.photo?.[0]?.url;
  const { patientPhoto, error: photoError } = usePatientPhoto({ photoUrl });
  useEffect(() => {
    if (photoError) {
      addNotification({
        type: 'warning',
        title: t('ERROR_DEFAULT_TITLE'),
        message: photoError.message,
      });
    }
  }, [photoError, addNotification, t]);

  // The route element is keyed by path, not by patientUuid, so navigating from one
  // patient to another reuses this component instance. Clear patient-scoped state
  // on that change so the previous patient's details cannot linger on screen.
  useEffect(() => {
    setSavedPatientUuid(null);
    setMetadata(undefined);
  }, [patientUuidFromUrl]);

  useEffect(() => {
    if (initialMetadata) {
      setMetadata(initialMetadata);
    }
  }, [initialMetadata]);

  useEffect(() => {
    if (metadata?.patientUuid) {
      setSavedPatientUuid(metadata.patientUuid);
    }
  }, [metadata]);

  // Use the appropriate mutation based on mode
  const createPatientMutation = useCreatePatient();
  const updatePatientMutation = useUpdatePatient();

  const isSaving =
    createPatientMutation.isPending || updatePatientMutation.isPending;

  const {
    isEnabled: isDuplicateCheckEnabled,
    featureURL: duplicateFeatureURL,
    isTrustedOrigin: isTrustedDuplicateOrigin,
    findDuplicates,
  } = useDuplicateCheck();
  const [duplicateMatch, setDuplicateMatch] = useState<{
    patients: Patient[];
    currentPatient: Patient;
  } | null>(null);
  const resolveDuplicateDecision = useRef<((proceed: boolean) => void) | null>(
    null,
  );
  const decideDuplicates = useCallback((proceed: boolean) => {
    setDuplicateMatch(null);
    resolveDuplicateDecision.current?.(proceed);
    resolveDuplicateDecision.current = null;
  }, []);
  useEffect(() => () => resolveDuplicateDecision.current?.(false), []);

  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    new Set(),
  );

  // Dispatch audit event when page is viewed. Guarded against StrictMode's mount->cleanup->mount double-invoke firing this twice for one page view.
  const hasDispatchedViewedNewPatientPage = useRef(false);
  useEffect(() => {
    if (!hasDispatchedViewedNewPatientPage.current) {
      dispatchAuditEvent({
        eventType: AUDIT_LOG_EVENT_DETAILS.VIEWED_NEW_PATIENT_PAGE
          .eventType as AuditEventType,
        module: AUDIT_LOG_EVENT_DETAILS.VIEWED_NEW_PATIENT_PAGE.module,
      });
      hasDispatchedViewedNewPatientPage.current = true;
    }
  }, []);

  const sections: RegistrationFormSection[] =
    registrationConfig?.registrationForm?.sections ?? [];

  // The Profile is always drawn first by the page, so it is not a block of a section.
  const getSectionBlocks = (section: RegistrationFormSection) =>
    getBlocksForSection(registrationConfig, section.id).filter(
      (block) => block.type !== 'profile',
    );

  const isSectionCollapsible = (section: RegistrationFormSection): boolean => {
    // Default: all config sections are collapsible unless explicitly set to false.
    // The Profile section (always visible, hardcoded above) serves as the
    // non-collapsible "first section" per the AC.
    return section.collapsible !== false;
  };

  const toggleSection = (sectionId: string) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(sectionId)) {
        next.delete(sectionId);
      } else {
        next.add(sectionId);
      }
      return next;
    });
  };

  const handleSave = async (): Promise<string | null> => {
    const isValid = validateAllSections(
      {
        profileRef: patientProfileRef,
        addressRef: patientAddressRef,
        contactRef: patientContactRef,
        additionalRef: patientAdditionalRef,
        relationshipsRef: patientRelationshipsRef,
        additionalIdentifiersRef: patientAdditionalIdentifiersRef,
      },
      addNotification,
      t,
      {
        shouldValidateAdditionalIdentifiers: shouldShowAdditionalIdentifiers,
      },
    );

    if (!isValid) {
      // Re-check validity per control to identify which sections to auto-expand
      const controlValidators: Record<string, () => boolean> = {
        address: () => patientAddressRef.current?.validate() ?? true,
        contactInfo: () => patientContactRef.current?.validate() ?? true,
        additionalInfo: () => patientAdditionalRef.current?.validate() ?? true,
        additionalIdentifiers: () =>
          shouldShowAdditionalIdentifiers
            ? (patientAdditionalIdentifiersRef.current?.validate() ?? true)
            : true,
        relationships: () =>
          patientRelationshipsRef.current?.validate() ?? true,
      };

      const sectionsWithErrors = new Set<string>();
      sections.forEach((section) => {
        if (!isSectionCollapsible(section)) return;
        const hasErrors = getSectionBlocks(section).some(
          (block) => !(controlValidators[block.type]?.() ?? true),
        );
        if (hasErrors) {
          sectionsWithErrors.add(section.id);
        }
      });

      const sectionsToExpand = new Set(expandedSections);
      sectionsWithErrors.forEach((sectionName) => {
        sectionsToExpand.add(sectionName);
      });
      setExpandedSections(sectionsToExpand);
      return null;
    }

    const formData = collectFormData(
      {
        profileRef: patientProfileRef,
        addressRef: patientAddressRef,
        contactRef: patientContactRef,
        additionalRef: patientAdditionalRef,
        relationshipsRef: patientRelationshipsRef,
        additionalIdentifiersRef: patientAdditionalIdentifiersRef,
      },
      addNotification,
      t,
    );

    if (!formData) {
      return null;
    }

    const checkDuplicates = isDuplicateCheckEnabled
      ? async (payload: Patient) => {
          let duplicates: Patient[];
          try {
            duplicates = await findDuplicates(payload);
          } catch {
            addNotification({
              type: 'error',
              title: t('ERROR_CHECKING_DUPLICATES'),
              message: t('ERROR_CHECKING_DUPLICATES_MESSAGE'),
            });
            throw new DuplicateCheckFailedError();
          }
          if (duplicates.length > 0) {
            setDuplicateMatch({
              patients: duplicates,
              currentPatient: withSavedIdentifiers(
                payload,
                patientDetails?.identifier,
              ),
            });
            const proceed = await new Promise<boolean>((resolve) => {
              resolveDuplicateDecision.current = resolve;
            });
            return proceed ? [] : duplicates;
          }
          return duplicates;
        }
      : undefined;

    try {
      if (patientUuid) {
        const response = await updatePatientMutation.mutateAsync({
          patientUuid,
          ...formData,
          additionalIdentifiersInitialData,
          checkDuplicates,
        });
        if (response?.id) {
          const displayName =
            [response.name?.[0]?.given?.join(' '), response.name?.[0]?.family]
              .filter(Boolean)
              .join(' ') || '';
          setMetadata(
            (previous) => previous && { ...previous, patientName: displayName },
          );
          patientRelationshipsRef.current?.removeDeletedRelationships();
          return response.id;
        }
      } else {
        const response = await createPatientMutation.mutateAsync({
          ...formData,
          checkDuplicates,
        });
        if (response?.id) {
          setSavedPatientUuid(response.id);
          navigate(getPatientUrl(response.id));
          return response.id;
        }
      }
      return null;
    } catch {
      return null;
    }
  };

  const shouldShowActions =
    Boolean(metadata?.patientUuid) || patientUuidFromUrl == null;
  const refs = useMemo<FormControlRefs>(
    () => ({
      profileRef: patientProfileRef,
      addressRef: patientAddressRef,
      contactRef: patientContactRef,
      additionalRef: patientAdditionalRef,
      additionalIdentifiersRef: patientAdditionalIdentifiersRef,
      relationshipsRef: patientRelationshipsRef,
    }),
    [],
  );

  const data = useMemo<FormControlData>(
    () => ({
      profileInitialData,
      addressInitialData,
      personAttributesInitialData,
      additionalIdentifiersInitialData,
      initialDobEstimated,
      patientPhoto: patientPhoto ?? undefined,
      relationshipsInitialData,
    }),
    [
      profileInitialData,
      addressInitialData,
      personAttributesInitialData,
      additionalIdentifiersInitialData,
      initialDobEstimated,
      patientPhoto,
      relationshipsInitialData,
    ],
  );

  const guards = useMemo<FormControlGuards>(
    () => ({
      shouldShowAdditionalIdentifiers,
      relationshipTypes,
    }),
    [shouldShowAdditionalIdentifiers, relationshipTypes],
  );

  const breadcrumbs = [
    {
      id: 'home',
      label: t('CREATE_PATIENT_BREADCRUMB_HOME'),
      href: BAHMNI_HOME_PATH,
    },
    {
      id: 'registration',
      label: t('CREATE_PATIENT_BREADCRUMB_REGISTRATION_SEARCH'),
      href: BAHMNI_REGISTRATION_SEARCH,
    },
    {
      id: 'current',
      label:
        patientUuid && metadata?.patientName
          ? metadata.patientName
          : t('CREATE_PATIENT_BREADCRUMB_CURRENT'),
      isCurrentPage: true,
    },
  ];
  return (
    <BaseLayout
      header={
        <Header
          breadcrumbItems={breadcrumbs}
          userMenu={<RegistrationUserMenu />}
        />
      }
      main={
        <div>
          <div className={styles.form}>
            <Tile className={styles.patientDetailsHeader}>
              <span className={styles.sectionTitle}>
                {patientUuid ? (
                  <div className={styles.infoContainer}>
                    <div
                      className={styles.patientId}
                    >{`${t('REGISTRATION_PATIENT_SEARCH_HEADER_ID')} : ${metadata?.patientIdentifier}`}</div>
                    <div
                      className={styles.registerDate}
                    >{`${t('CREATE_PATIENT_REGISTERED_ON')} ${metadata?.registerDate}`}</div>
                  </div>
                ) : (
                  t('CREATE_PATIENT_HEADER_TITLE')
                )}
              </span>
            </Tile>
          </div>
          <div
            className={`${styles.formContainer} ${styles.profileSectionContainer}`}
          >
            <Profile
              ref={patientProfileRef}
              initialData={profileInitialData}
              initialDobEstimated={initialDobEstimated}
              initialPhoto={patientPhoto}
            />
          </div>
          {sections.map((section) => (
            <PatientRegisterSection
              key={section.id}
              section={section}
              blocks={getSectionBlocks(section)}
              refs={refs}
              data={data}
              guards={guards}
              isCollapsible={isSectionCollapsible(section)}
              isExpanded={
                !isSectionCollapsible(section) ||
                expandedSections.has(section.id)
              }
              onToggle={() => toggleSection(section.id)}
            />
          ))}

          {/* Footer Actions */}
          {shouldShowActions && (
            <div className={styles.formActions}>
              <Button
                kind="tertiary"
                onClick={() => navigate('/registration/search')}
                data-testid="back-to-patient-search-button"
              >
                {t('CREATE_PATIENT_BACK_TO_SEARCH')}
              </Button>
              <div className={styles.actionButtons}>
                <Button
                  kind="tertiary"
                  onClick={handleSave}
                  disabled={isSaving}
                  data-testid="save-patient-button"
                >
                  {t('CREATE_PATIENT_SAVE')}
                </Button>
                {patientUuid && (
                  <DocumentPrintButton
                    printOptions={filteredPrintOptions}
                    renderContext={{
                      patientUuid,
                      patientUUID: patientUuid,
                    }}
                    disabled={isSaving}
                    data-testid="print-registration-card"
                  />
                )}
                <RegistrationActions
                  extensionPointId="org.bahmni.registration.navigation"
                  onBeforeNavigate={handleSave}
                  disabled={isSaving}
                />
              </div>
            </div>
          )}
          {duplicateMatch && duplicateFeatureURL && (
            <DuplicatePatientFrame
              featureURL={duplicateFeatureURL}
              patients={duplicateMatch.patients}
              currentPatient={duplicateMatch.currentPatient}
              isTrustedOrigin={isTrustedDuplicateOrigin}
              onClose={() => decideDuplicates(false)}
              onProceed={() => decideDuplicates(true)}
            />
          )}
        </div>
      }
    />
  );
};
export default PatientRegister;
