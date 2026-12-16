import {
  CodeSnippetSkeleton,
  Column,
  LabelValue,
  Grid,
  Tag,
  Tile,
  MenuButton,
  MenuItem,
  MenuItemDivider,
  Loading,
} from '@bahmni/design-system';
import {
  useTranslation,
  getProgramByUUID,
  updateProgramState,
  formatDateTime,
  camelToScreamingSnakeCase,
  hasPrivilege,
  getEpisodeOfCare,
} from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNotification } from '../notification';
import { useUserPrivilege } from '../userPrivileges/useUserPrivilege';
import CancelEpisodeOfCareModal from './CancelEpisodeOfCareModal';
import {
  EDIT_PATIENT_PROGRAMS_PRIVILEGE,
  EPISODE_OF_CARE_FIELDS,
  KNOWN_FIELDS,
} from './constants';
import {
  AllowedState,
  ProgramAction,
  ProgramDetailsViewModel,
  ProgramField,
} from './model';
import ReopenEpisodeOfCareModal from './ReopenEpisodeOfCareModal';
import styles from './styles/ProgramDetails.module.scss';
import {
  createProgramDetailsViewModel,
  extractProgramAttributeNames,
} from './utils';

export const programsQueryKeys = (programUUID: string) =>
  ['programs', programUUID] as const;

const fetchProgramDetails = async (
  programUUID: string,
  programAttributes: string[],
  hasEpisodeOfCareField: boolean,
): Promise<ProgramDetailsViewModel> => {
  const response = await getProgramByUUID(programUUID!);
  if (hasEpisodeOfCareField && response.episodeUuid) {
    const episodeOfCare = await getEpisodeOfCare(response.episodeUuid);
    return createProgramDetailsViewModel(
      response,
      programAttributes,
      episodeOfCare,
    );
  }
  return createProgramDetailsViewModel(response, programAttributes);
};

export const fetchProgramDetailsForFields = (
  programUUID: string,
  fields: ProgramField[] | undefined,
): Promise<ProgramDetailsViewModel> =>
  fetchProgramDetails(
    programUUID,
    extractProgramAttributeNames(fields),
    (fields ?? []).some((field) => EPISODE_OF_CARE_FIELDS.includes(field.name)),
  );

interface ProgramDetailsProps {
  programUUID: string;
  config: {
    fields: ProgramField[];
    actions?: ProgramAction[];
  };
}

/**
 * Component to display programs details
 */
const ProgramDetails: React.FC<ProgramDetailsProps> = ({
  programUUID,
  config,
}) => {
  const { t } = useTranslation();
  const { addNotification } = useNotification();
  const [isUpdatingState, setIsUpdatingState] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [isReopenModalOpen, setIsReopenModalOpen] = useState(false);
  const { userPrivileges } = useUserPrivilege();
  const hasEditPatientProgramsPrivilege = hasPrivilege(
    userPrivileges,
    EDIT_PATIENT_PROGRAMS_PRIVILEGE,
  );

  const programAttributes = useMemo(
    () => extractProgramAttributeNames(config?.fields),
    [config?.fields],
  );

  const hasEpisodeOfCareField = useMemo(
    () =>
      (config?.fields ?? []).some((field) =>
        EPISODE_OF_CARE_FIELDS.includes(field.name),
      ),
    [config?.fields],
  );

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: programsQueryKeys(programUUID!),
    queryFn: () =>
      fetchProgramDetails(
        programUUID!,
        programAttributes,
        hasEpisodeOfCareField,
      ),
    enabled: !!programUUID,
  });

  const handleButtonClick = (stateUuid: string) => {
    setIsUpdatingState(true);
    updateProgramState(programUUID, stateUuid)
      .then(() => {
        refetch();
        addNotification({
          type: 'success',
          title: t('PROGRAM_STATE_UPDATED_SUCCESSFULLY_TITLE'),
          message: t('PROGRAM_STATE_UPDATED_SUCCESSFULLY_MESSAGE'),
        });
      })
      .catch((error) => {
        const errorString = String(error);
        const start = errorString.indexOf('[') + 1;
        const end = errorString.indexOf(']');

        const errorMessage =
          start > 0 && end > start
            ? t(camelToScreamingSnakeCase(errorString.substring(start, end)))
            : t('PROGRAM_DETAILS_ERROR_UPDATING_STATE');
        addNotification({
          type: 'error',
          title: t('PROGRAM_DETAILS_STATE_CHANGE_ERROR_TITLE'),
          message: errorMessage,
        });
      })
      .finally(() => {
        setIsUpdatingState(false);
      });
  };

  const headers: Record<string, string> = useMemo(() => {
    if (!config?.fields || config.fields.length === 0) return {};
    return config.fields.reduce(
      (acc, field) => {
        acc[field.name] = t(
          `PROGRAMS_TABLE_HEADER_${camelToScreamingSnakeCase(field.name)}`,
        );
        return acc;
      },
      {} as Record<string, string>,
    );
  }, [config?.fields]);

  if (isLoading) {
    return (
      <div
        id="patient-programs-table-loading"
        data-testid="patient-programs-table-loading-test-id"
        aria-label="patient-programs-table-loading-aria-label"
      >
        <CodeSnippetSkeleton type="multi" className={styles.loading} />
      </div>
    );
  }

  if (!programUUID || isError || !data) {
    return (
      <div
        id="patient-programs-table-error"
        data-testid="patient-programs-table-error-test-id"
        aria-label="patient-programs-table-error-aria-label"
        className={styles.error}
      >
        {t('ERROR_FETCHING_PROGRAM_DETAILS')}
      </div>
    );
  }

  const actions = config?.actions ?? [];
  const isActionState = (state: AllowedState) =>
    actions.some((action) => action.stateConceptUuid === state.conceptUuid);
  const transitionStates = data.allowedStates.filter(
    (state) => !isActionState(state),
  );

  const findAvailableAction = (type: string) =>
    actions.find(
      (action) =>
        action.type === type &&
        data.allowedStates.some(
          (state) => state.conceptUuid === action.stateConceptUuid,
        ) &&
        action.requiredPrivileges.every((privilege) =>
          hasPrivilege(userPrivileges, privilege),
        ),
    );

  const cancelAction = findAvailableAction('cancel');
  const cancelState = data.allowedStates.find(
    (state) => state.conceptUuid === cancelAction?.stateConceptUuid,
  );
  const reopenAction = findAvailableAction('reopen');
  const reopenState = data.allowedStates.find(
    (state) => state.conceptUuid === reopenAction?.stateConceptUuid,
  );

  const renderStateMenuItems = (allowedStates: AllowedState[]) =>
    allowedStates.map((state) => (
      <MenuItem
        id={`patient-programs-${state.uuid}-button`}
        testId={`patient-programs-${state.uuid}-button-test-id`}
        aria-label={`patient-programs-${state.uuid}-button-aria-label`}
        key={state.uuid}
        label={t(
          `PROGRAMS_STATE_BUTTON_${camelToScreamingSnakeCase(state.display)}`,
          state.display,
        )}
        onClick={() => handleButtonClick(state.uuid)}
      />
    ));

  const renderButtons = (allowedStates: AllowedState[]) => (
    <MenuButton
      label={t('PROGRAM_ACTIONS_BUTTON')}
      kind="primary"
      size="sm"
      disabled={isUpdatingState}
    >
      {renderStateMenuItems(allowedStates)}
      {reopenAction && (
        <MenuItem
          id="patient-programs-reopen-action"
          testId="patient-programs-reopen-action-test-id"
          aria-label="patient-programs-reopen-action-aria-label"
          label={t(reopenAction.label)}
          onClick={() => setIsReopenModalOpen(true)}
        />
      )}
      {(allowedStates.length > 0 || reopenAction) && cancelAction && (
        <MenuItemDivider />
      )}
      {cancelAction && (
        <MenuItem
          id="patient-programs-cancel-action"
          testId="patient-programs-cancel-action-test-id"
          aria-label="patient-programs-cancel-action-aria-label"
          kind="danger"
          className={styles.cancelMenuItem}
          label={t(cancelAction.label)}
          onClick={() => setIsCancelModalOpen(true)}
        />
      )}
    </MenuButton>
  );

  const enableButtons =
    data.allowedStates &&
    data.allowedStates.length > 0 &&
    hasEditPatientProgramsPrivilege &&
    (transitionStates.length > 0 || !!cancelAction || !!reopenAction);

  const renderAttributeValue = (field: string) => {
    const raw = data?.attributes?.[field];
    if (!raw) return '-';

    if (raw instanceof Date) {
      return formatDateTime(raw, t).formattedResult;
    }

    const fieldConfig = config?.fields?.find((f) => f.name === field);
    if (fieldConfig?.enableTranslation) {
      return t(
        `PROGRAM_ATTRIBUTE_VALUE_${camelToScreamingSnakeCase(field)}_${camelToScreamingSnakeCase(raw)}`,
        raw,
      );
    }
    return raw;
  };

  const renderKnownField = (field: string) => {
    switch (field) {
      case 'programName':
        return data.programName;
      case 'startDate':
        return formatDateTime(data.dateEnrolled, t).formattedResult;
      case 'endDate':
        return data.dateCompleted
          ? formatDateTime(data.dateCompleted, t).formattedResult
          : '-';
      case 'outcome':
        return data.outcomeName ?? '-';
      case 'state':
        return data.currentStateName ?? '-';
      case 'careManager':
        return data?.careManagerDisplay ?? '-';
    }
  };

  return (
    <div
      id="patient-programs-tile"
      data-testid="patient-programs-tile-test-id"
      aria-label="patient-programs-tile-aria-label"
      className={styles.programDetails}
    >
      <div
        id="patient-programs-header"
        data-testid="patient-programs-header-test-id"
        aria-label="patient-programs-header-aria-label"
        className={styles.header}
      >
        <Tile
          id="program-name"
          testId="program-name-test-id"
          title={data.programName}
          className={styles.title}
        >
          {data.programName}
          <Tag
            id="program-status"
            testId="program-status-test-id"
            type="outline"
          >
            {data.currentStateName}
          </Tag>
        </Tile>
        {enableButtons && (
          <div
            id="patient-programs-state-change-button-group"
            data-testid="patient-programs-state-change-button-group-test-id"
            aria-label="patient-programs-state-change-button-group-aria-label"
            role="group"
            className={styles.buttons}
          >
            {renderButtons(transitionStates)}
          </div>
        )}
      </div>
      <Grid className={styles.grid}>
        {Object.keys(headers).map((field) => (
          <Column sm={2} md={2} lg={3} key={field}>
            <LabelValue
              id={`program-details-${field}`}
              label={headers[field]}
              value={
                KNOWN_FIELDS.includes(field)
                  ? renderKnownField(field)
                  : renderAttributeValue(field)
              }
            />
          </Column>
        ))}
      </Grid>
      {isCancelModalOpen && cancelAction && cancelState && (
        <CancelEpisodeOfCareModal
          programUuid={programUUID}
          stateUuid={cancelState.uuid}
          action={cancelAction}
          onClose={() => setIsCancelModalOpen(false)}
          onSuccess={() => {
            setIsCancelModalOpen(false);
            refetch();
          }}
        />
      )}
      {isReopenModalOpen && reopenAction && reopenState && (
        <ReopenEpisodeOfCareModal
          programUuid={programUUID}
          stateUuid={reopenState.uuid}
          dateCompleted={data.dateCompleted}
          action={reopenAction}
          onClose={() => setIsReopenModalOpen(false)}
          onSuccess={() => {
            setIsReopenModalOpen(false);
            refetch();
          }}
        />
      )}
      {isUpdatingState &&
        createPortal(
          <div
            id="program-details-loading-overlay"
            data-testid="program-details-loading-overlay-test-id"
            aria-label="program-details-loading-overlay-aria-label"
          >
            <Loading active withOverlay />
          </div>,
          document.body,
        )}
    </div>
  );
};

export default ProgramDetails;
