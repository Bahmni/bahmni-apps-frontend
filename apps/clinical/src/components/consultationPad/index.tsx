import { ActionArea } from '@bahmni/design-system';
import {
  AUDIT_LOG_EVENT_DETAILS,
  type AuditEventType,
  dispatchAuditEvent,
  dispatchConsultationSaved,
  dispatchCDSSResults,
  findActiveEncounterInSession,
  getConfig,
  getEncounterByUuid,
  invokeCDSSRule,
  type CDSSCheckEventDetail,
  type CDSSServerConfig,
  useCDSSCheckListener,
  useTranslation,
  type ConsultationEventPayload,
} from '@bahmni/services';
import { useActivePractitioner, useNotification } from '@bahmni/widgets';
import { useQuery } from '@tanstack/react-query';
import type { Bundle, BundleEntry, MedicationRequest } from 'fhir/r4';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  useState,
} from 'react';
import { CDSS_SERVER_CONFIG_URL } from '../../constants/app';
import {
  CONSULTATION_ERROR_MESSAGES,
  ERROR_TITLES,
} from '../../constants/errors';
import { MEDICATIONS_INPUT_CONTROL_KEY } from '../../constants/medications';
import { useActionAreaExpandProps } from '../../hooks/useActionAreaExpandProps';
import { useClinicalAppData } from '../../hooks/useClinicalAppData';
import { useEncounterConcepts } from '../../hooks/useEncounterConcepts';
import { useClinicalConfig } from '../../providers/clinicalConfig';
import { useEncounterDetailsStore } from '../../stores/encounterDetailsStore';
import { useObservationFormsStore } from '../../stores/observationFormsStore';
import { InputControlRenderer } from '../forms';
import { getMedicationRequestStore } from '../forms/medicationRequest/store';
import type { EncounterContext } from '../forms/models';
import ObservationFormsContainer from '../forms/observations/ObservationFormsContainer';
import cdssConfigSchema from './cdssConfigSchema.json';
import { ENCOUNTER_DETAILS_INPUT_CONTROL_KEY } from './constants';
import { submitConsultation } from './services';
import styles from './styles/index.module.scss';
import {
  captureUpdatedResources,
  getActiveEncounter,
  getActiveEntries,
  getPadTitleKey,
  loadEncounterInputControls,
  resolveSubmissionEntries,
} from './utils';

interface ConsultationPadProps {
  encounterSessionStartContext: ConsultationEventPayload;
  onClose: () => void;
  isActionAreaExpanded?: boolean;
  onToggleActionAreaExpand?: () => void;
}

const ConsultationPad: React.FC<ConsultationPadProps> = ({
  encounterSessionStartContext,
  onClose,
  isActionAreaExpanded,
  onToggleActionAreaExpand,
}) => {
  const context = encounterSessionStartContext.context;
  const action = encounterSessionStartContext.action;
  const encounterType = context?.encounterType;
  const sourceEncounterUuid = action ? context?.encounter?.id : undefined;
  const directFormMode = context?.directFormMode;
  const { t } = useTranslation();
  const { addNotification } = useNotification();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [shouldLoadCDSSConfig, setShouldLoadCDSSConfig] = useState(false);
  const pendingCDSSCheckRef = useRef<CDSSCheckEventDetail | null>(null);

  const { clinicalConfig } = useClinicalConfig();
  const registry = useMemo(
    () => loadEncounterInputControls(clinicalConfig?.consultationPad),
    [clinicalConfig],
  );

  const {
    data: cdssServerConfig,
    isLoading: isCdssServerConfigLoading,
    error: cdssServerConfigError,
  } = useQuery({
    queryKey: ['cdssConfig'],
    queryFn: () =>
      getConfig<CDSSServerConfig[]>(CDSS_SERVER_CONFIG_URL, cdssConfigSchema),
    enabled: shouldLoadCDSSConfig,
  });

  useEffect(() => {
    if (cdssServerConfigError) {
      addNotification({
        title: t('ERROR_DEFAULT_TITLE'),
        message: t('CDSS_CONFIG_LOAD_ERROR', {
          errorMessage: cdssServerConfigError.message,
        }),
        type: 'error',
      });
      pendingCDSSCheckRef.current = null;
    }
  }, [cdssServerConfigError, addNotification, t]);

  const {
    encounterConcepts,
    loading: loadingEncounterTypes,
    error: encounterTypesError,
  } = useEncounterConcepts();

  const isEncounterTypePropInvalid = useMemo(() => {
    if (!encounterType || loadingEncounterTypes) return false;
    return !encounterConcepts?.encounterTypes.some(
      (et) => et.name === encounterType,
    );
  }, [encounterType, encounterConcepts, loadingEncounterTypes]);

  const resolvedEncounterType = useMemo(() => {
    return (
      encounterType ??
      (clinicalConfig?.consultationPad?.inputControls?.find(
        (c) => c.type === ENCOUNTER_DETAILS_INPUT_CONTROL_KEY,
      )?.metadata?.defaultEncounterType as string | undefined) ??
      null
    );
  }, [encounterType, clinicalConfig]);

  const activeEntries = useMemo(() => {
    const effectiveCtx = context
      ? {
          ...context,
          encounterType:
            context.encounterType ?? resolvedEncounterType ?? undefined,
        }
      : resolvedEncounterType
        ? { encounterType: resolvedEncounterType }
        : undefined;
    return getActiveEntries(registry, effectiveCtx, action);
  }, [registry, resolvedEncounterType, context, action]);

  const subscribeAll = useCallback(
    (cb: () => void) => {
      const unsubscribes = activeEntries.map((entry) => entry.subscribe(cb));
      return () => unsubscribes.forEach((unsub) => unsub());
    },
    [activeEntries],
  );

  const hasConsultationData = useSyncExternalStore(subscribeAll, () =>
    activeEntries.some((entry) => entry.hasData()),
  );

  const isEncounterDetailsFormReady = useEncounterDetailsStore(
    (state) => state.isEncounterDetailsFormReady,
  );
  const isError = useEncounterDetailsStore((state) => state.isError);
  const selectedEncounterType = useEncounterDetailsStore(
    (state) => state.selectedEncounterType,
  );

  useEffect(() => {
    useEncounterDetailsStore
      .getState()
      .setRequestedEncounterType(resolvedEncounterType);
  }, [resolvedEncounterType]);

  const { patientId, activeVisitId, activeEpisodeId, episodeOfCare } =
    useClinicalAppData();

  const currentEpisodeEncounterUuids = activeEpisodeId
    ? episodeOfCare.find((eoc) => eoc.uuid === activeEpisodeId)?.encounterUuids
    : undefined;

  const { practitioner } = useActivePractitioner();
  const { data: sessionEncounter, status: sessionEncounterStatus } = useQuery({
    queryKey: [
      'activeEncounter',
      patientId,
      practitioner?.uuid,
      selectedEncounterType?.uuid,
      activeEpisodeId,
      currentEpisodeEncounterUuids,
    ],
    queryFn: () =>
      findActiveEncounterInSession(
        patientId!,
        practitioner?.uuid,
        undefined,
        selectedEncounterType?.uuid,
        currentEpisodeEncounterUuids,
      ),
    staleTime: 0,
    enabled: !!(patientId && practitioner?.uuid && selectedEncounterType?.uuid),
  });
  const {
    data: sourceEncounter,
    isLoading: sourceEncounterLoading,
    error: sourceEncounterError,
  } = useQuery({
    queryKey: ['encounter', sourceEncounterUuid],
    queryFn: ({ signal }) =>
      getEncounterByUuid(sourceEncounterUuid!, { signal }),
    enabled: !!sourceEncounterUuid,
  });

  useEffect(() => {
    if (sourceEncounterError) {
      addNotification({
        title: t('ERROR_DEFAULT_TITLE'),
        message: t('CONSULTATION_ERROR_GENERIC'),
        type: 'error',
        timeout: 5000,
      });
    }
  }, [sourceEncounterError, addNotification, t]);

  const activeEncounter = getActiveEncounter({
    sourceEncounterUuid,
    sourceEncounter,
    sessionEncounter,
    sessionEncounterStatus,
  });

  const effectiveContext = useMemo<ConsultationEventPayload>(
    () => ({ ...encounterSessionStartContext, activeEncounter }),
    [encounterSessionStartContext, activeEncounter],
  );

  useEffect(() => {
    const periodStart = sessionEncounter?.period?.start;
    if (periodStart) {
      const date = new Date(periodStart);
      useEncounterDetailsStore
        .getState()
        .setConsultationDate(isNaN(date.getTime()) ? new Date() : date);
    } else if (
      sessionEncounterStatus === 'success' ||
      sessionEncounterStatus === 'error'
    ) {
      useEncounterDetailsStore.getState().setConsultationDate(new Date());
    }
  }, [sessionEncounter, sessionEncounterStatus]);

  const encounterForSubmission = activeEncounter ?? null;

  const episodeOfCareUuids = episodeOfCare.map((eoc) => eoc.uuid);
  const statDurationInMilliseconds =
    clinicalConfig?.consultationPad?.statDurationInMilliseconds;

  const {
    viewingForm,
    setViewingForm,
    updateFormData,
    getFormData,
    removeForm,
  } = useObservationFormsStore();

  const actionAreaExpandProps = useActionAreaExpandProps({
    isExpanded: isActionAreaExpanded,
    onToggleExpand: onToggleActionAreaExpand,
    disabled: !!viewingForm,
  });

  // Seed medication store with FHIR resources for edit mode
  useEffect(() => {
    const editMedications =
      action?.type === 'update' &&
      action.resources?.every((r) => r.resourceType === 'MedicationRequest')
        ? (action.resources as MedicationRequest[])
        : [];
    const medStore = getMedicationRequestStore(MEDICATIONS_INPUT_CONTROL_KEY);
    medStore.getState().setPendingFhirEdits(editMedications);
  }, [action]);

  useEffect(() => {
    return () => activeEntries.forEach((entry) => entry.reset());
  }, []);

  const buildComprehensiveCDSSBundle = useCallback((): Bundle => {
    const entries: BundleEntry[] = [];

    activeEntries.forEach((entry) => {
      if (entry.hasData() && entry.createBundleEntries) {
        const ctx: EncounterContext = {
          encounterSubject: {
            reference: `Patient/${patientId}`,
          },
          encounterReference: activeEncounter?.id ?? '',
          practitionerUUID: practitioner?.uuid ?? '',
          consultationDate: new Date(),
          statDurationInMilliseconds,
        };
        const controlEntries = entry.createBundleEntries(ctx);
        entries.push(...controlEntries);
      }
    });

    return {
      resourceType: 'Bundle',
      type: 'collection',
      entry: entries,
    };
  }, [
    activeEntries,
    encounterSessionStartContext,
    activeEncounter,
    practitioner,
    statDurationInMilliseconds,
  ]);

  const processCDSSCheck = useCallback(
    async (detail: CDSSCheckEventDetail) => {
      const { controlKey, itemId, rules } = detail;

      if (!cdssServerConfig) {
        return;
      }

      const dataBundle = buildComprehensiveCDSSBundle();

      const resolvedVisitId =
        activeVisitId ?? activeEncounter?.partOf?.reference?.split('/')[1];

      const context = {
        patientId: patientId!,
        visitId: resolvedVisitId,
        episodeId: activeEpisodeId ?? undefined,
      };

      const cardPromises = rules.map((rule) =>
        invokeCDSSRule(cdssServerConfig, rule, context, dataBundle).catch(
          () => {
            addNotification({
              title: t('ERROR_DEFAULT_TITLE'),
              message: t('CDSS_RULE_INVOCATION_ERROR', {
                controlKey,
                eventType: rule.event,
              }),
              type: 'error',
            });
            return [];
          },
        ),
      );

      const cardArrays = await Promise.all(cardPromises);
      const cards = cardArrays.flat();

      dispatchCDSSResults({
        cards,
        triggerItemId: itemId,
        controlKey,
      });

      pendingCDSSCheckRef.current = null;
    },
    [
      cdssServerConfig,
      buildComprehensiveCDSSBundle,
      activeEncounter,
      patientId,
      activeVisitId,
      activeEpisodeId,
      addNotification,
      t,
    ],
  );

  // Process pending CDSS check when config becomes available
  useEffect(() => {
    if (
      cdssServerConfig &&
      !isCdssServerConfigLoading &&
      pendingCDSSCheckRef.current
    ) {
      processCDSSCheck(pendingCDSSCheckRef.current);
    }
  }, [cdssServerConfig, isCdssServerConfigLoading, processCDSSCheck]);

  const handleCDSSCheck = useCallback(
    async (detail: CDSSCheckEventDetail) => {
      const { rules } = detail;

      if (!rules || rules.length === 0) return;

      // Store the pending check to trigger config loading
      pendingCDSSCheckRef.current = detail;

      // If config is already loaded and not loading, process immediately
      if (cdssServerConfig && !isCdssServerConfigLoading) {
        await processCDSSCheck(detail);
      } else if (!shouldLoadCDSSConfig) {
        // Trigger config loading
        setShouldLoadCDSSConfig(true);
      }
    },
    [
      cdssServerConfig,
      isCdssServerConfigLoading,
      processCDSSCheck,
      shouldLoadCDSSConfig,
    ],
  );

  useCDSSCheckListener(handleCDSSCheck);

  const handleSubmit = async (): Promise<boolean> => {
    const validationResults = activeEntries.map((entry) => ({
      key: entry.key,
      valid: entry.validate(),
    }));

    const obsFormsResult = validationResults.find(
      (r) => r.key === 'observationForms',
    );
    if (obsFormsResult && !obsFormsResult.valid) {
      addNotification({
        title: t('OBSERVATION_FORMS_MANDATORY_ERROR_TITLE'),
        message: t('OBSERVATION_FORMS_MANDATORY_ERROR_MESSAGE'),
        type: 'error',
        timeout: 5000,
      });
    }

    if (!validationResults.every((r) => r.valid)) return false;

    const hasCriticalCDSCards = activeEntries.some(
      (entry) => entry.hasCriticalCDSCards?.() === true,
    );

    if (hasCriticalCDSCards) {
      addNotification({
        title: t('CDSS_CRITICAL_ALERT_TITLE'),
        message: t('CDSS_CRITICAL_ALERT_MESSAGE'),
        type: 'error',
        timeout: 5000,
      });
      return false;
    }

    const notifySaved = (
      patientUUID: string,
      updatedResources: ReturnType<typeof captureUpdatedResources>,
      updatedConcepts: Map<string, string>,
    ) =>
      dispatchConsultationSaved({
        patientUUID,
        updatedResources,
        updatedConcepts,
      });

    try {
      setIsSubmitting(true);

      // If any active entry has a direct submit handler, call it directly.
      const { directSubmitEntries, bundleEntries } =
        await resolveSubmissionEntries(activeEntries);

      // Skip bundle submission if all data was handled by direct submit
      if (directSubmitEntries.length > 0 && bundleEntries.length === 0) {
        const updatedResources = captureUpdatedResources(activeEntries);

        try {
          for (const entry of directSubmitEntries) {
            await entry.onDirectSubmit!();
          }
        } finally {
          // A direct-submit entry can save several records (e.g. non-coded
          // allergies), so a failure may still leave some persisted. Always
          // refresh the widgets; an extra refetch is harmless if nothing saved.
          notifySaved(
            useEncounterDetailsStore.getState().patientUUID ?? '',
            updatedResources,
            new Map(),
          );
        }

        addNotification({
          title: t('CONSULTATION_SUBMITTED_SUCCESS_TITLE'),
          message: t('CONSULTATION_SUBMITTED_SUCCESS_MESSAGE'),
          type: 'success',
          timeout: 5000,
        });

        activeEntries.forEach((entry) => entry.reset());
        onClose();
        return true;
      }

      const result = await submitConsultation({
        activeEncounter: encounterForSubmission,
        episodeOfCareUuids,
        statDurationInMilliseconds,
        activeEntries,
      });

      dispatchAuditEvent({
        eventType: AUDIT_LOG_EVENT_DETAILS.EDIT_ENCOUNTER
          .eventType as AuditEventType,
        patientUuid: result.patientUUID,
        messageParams: { encounterType: result.encounterTypeName },
      });

      // Capture before onSubmitSuccess, which can mark entries as saved
      const updatedResources = captureUpdatedResources(activeEntries);

      bundleEntries.forEach((entry) => entry.onSubmitSuccess?.(result));
      bundleEntries.forEach((entry) => {
        const warning = entry.getSubmissionWarning?.();
        if (warning) {
          addNotification({
            title: t(warning.title),
            message: t(warning.message),
            type: 'warning',
            timeout: 8000,
          });
        }
      });

      // The bundle is fully persisted at this point. Reset entries that only
      // contributed to the bundle now, so a direct-submit failure below can
      // never cause the bundle to be resubmitted on retry. Entries that still
      // have pending direct-submit data (e.g. allergies with both coded and
      // non-coded entries) keep their store until their own onDirectSubmit
      // succeeds below.
      const bundleOnlyEntries = bundleEntries.filter(
        (entry) => !directSubmitEntries.includes(entry),
      );
      bundleOnlyEntries.forEach((entry) => entry.reset());

      // Run direct-submit entries only after the bundle succeeds, so a bundle
      // failure never leaves one persisted (e.g. a non-coded allergy saved
      // via REST) with no corresponding encounter. Direct-submit calls are
      // idempotent via resourceId, so a failure here is safe to retry without
      // resubmitting the bundle, which is already reset above.
      try {
        for (const entry of directSubmitEntries) {
          await entry.onDirectSubmit!();
        }
      } catch {
        addNotification({
          title: t(ERROR_TITLES.CONSULTATION_ERROR),
          message: t(CONSULTATION_ERROR_MESSAGES.PARTIAL_SAVE),
          type: 'error',
          timeout: 5000,
        });
        return false;
      } finally {
        notifySaved(
          result.patientUUID,
          updatedResources,
          result.updatedConcepts,
        );
      }

      addNotification({
        title: t('CONSULTATION_SUBMITTED_SUCCESS_TITLE'),
        message: t('CONSULTATION_SUBMITTED_SUCCESS_MESSAGE'),
        type: 'success',
        timeout: 5000,
      });

      directSubmitEntries.forEach((entry) => entry.reset());
      onClose();
      return true;
    } catch (error) {
      const submitError =
        error instanceof Error
          ? error
          : new Error('CONSULTATION_ERROR_GENERIC');
      const showError = (message: string) =>
        addNotification({
          title: t(ERROR_TITLES.CONSULTATION_ERROR),
          message: t(message),
          type: 'error',
          timeout: 5000,
        });
      const handled = activeEntries
        .map((entry) =>
          entry.onSubmitError?.(submitError, { closePad: onClose, showError }),
        )
        .some(Boolean);
      if (!handled) showError(submitError.message);
      // A handled error has already closed the pad: nothing to restore.
      return handled;
    } finally {
      setIsSubmitting(false);
    }
  };

  // In direct form mode the form view is closed before submit; restore it if
  // the submit fails so the pad does not stay on the loading spinner.
  const handleDirectModeSubmit = async () => {
    const formToRestore = viewingForm;
    const submitted = await handleSubmit();
    if (!submitted && formToRestore) setViewingForm(formToRestore);
  };

  const handleCancel = () => {
    activeEntries.forEach((entry) => entry.reset());
    onClose();
  };

  const hasError =
    isError || isEncounterTypePropInvalid || !!encounterTypesError;

  const renderPadContent = (() => {
    if (hasError)
      return (
        <div className={styles.error}>
          <h3>{t('CONSULTATION_PAD_ERROR_TITLE')}</h3>
          <p>{t('CONSULTATION_PAD_ERROR_BODY')}</p>
        </div>
      );
    return (
      <div className={styles.formList}>
        {activeEntries.map((entry) => (
          <InputControlRenderer
            key={entry.key}
            entry={entry}
            encounterType={resolvedEncounterType!}
            encounterSessionStartContext={effectiveContext}
          />
        ))}
      </div>
    );
  })();

  const isEditMode = action?.type === 'update';
  const isMedicationEditMode =
    action?.type === 'update' &&
    (action.resourceType === 'MedicationRequest' ||
      action.resources?.[0]?.resourceType === 'MedicationRequest');
  const medStore = getMedicationRequestStore(MEDICATIONS_INPUT_CONTROL_KEY);
  const editChangesExist = useSyncExternalStore(
    (cb) => medStore.subscribe(cb),
    () => {
      if (!isEditMode || !isMedicationEditMode) return true;
      return medStore.getState().hasEditChanges();
    },
  );

  const isPrimaryButtonDisabled =
    hasError ||
    !isEncounterDetailsFormReady ||
    isSubmitting ||
    !hasConsultationData ||
    !editChangesExist ||
    sourceEncounterLoading ||
    activeEncounter === undefined;
  return (
    <>
      <ActionArea
        data-testid="consultation-pad-action-area"
        title={
          hasError ? '' : t(getPadTitleKey(context, action, activeEntries))
        }
        primaryButtonText={t('CONSULTATION_PAD_DONE_BUTTON')}
        onPrimaryButtonClick={handleSubmit}
        isPrimaryButtonDisabled={isPrimaryButtonDisabled}
        hidden={!!viewingForm}
        secondaryButtonText={t('CONSULTATION_PAD_CANCEL_BUTTON')}
        onSecondaryButtonClick={handleCancel}
        content={renderPadContent}
        {...actionAreaExpandProps}
      />
      {viewingForm && (
        <ObservationFormsContainer
          onViewingFormChange={setViewingForm}
          viewingForm={viewingForm}
          onRemoveForm={removeForm}
          onFormObservationsChange={updateFormData}
          existingObservations={getFormData(viewingForm.uuid)?.observations}
          directMode={directFormMode}
          onDirectModeSubmit={
            directFormMode ? handleDirectModeSubmit : undefined
          }
          onDirectModeCancel={directFormMode ? handleCancel : undefined}
          encounterSessionStartContext={effectiveContext}
          isActionAreaExpanded={isActionAreaExpanded}
          onToggleActionAreaExpand={onToggleActionAreaExpand}
        />
      )}
    </>
  );
};

export default ConsultationPad;
