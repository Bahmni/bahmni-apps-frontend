import { OverflowMenu, OverflowMenuItem } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import React from 'react';
import type {
  RadiologyInvestigationViewModel,
  RadiologyOrderAction,
} from '../models';
import { handleRadiologyAction } from './actionHandlers';

interface ActionsProps {
  actions: RadiologyOrderAction[];
  investigation: RadiologyInvestigationViewModel;
  patientUUID: string;
  categoryName: string;
}

const Actions: React.FC<ActionsProps> = ({
  actions,
  investigation,
  patientUUID,
  categoryName,
}) => {
  const { t } = useTranslation();

  if (actions.length === 0) return null;

  return (
    <OverflowMenu
      id={`${investigation.id}-actions-menu`}
      testId={`${investigation.id}-actions-menu`}
      aria-label={t('RADIOLOGY_ACTIONS_MENU_LABEL')}
      flipped
      size="sm"
    >
      {actions.map((action) => (
        <OverflowMenuItem
          id={`${investigation.id}-action-${action.type}`}
          testId={`${investigation.id}-action-${action.type}`}
          key={action.type}
          itemText={t(action.label)}
          isDelete={false}
          onClick={() =>
            handleRadiologyAction(action, investigation, {
              patientUUID,
              categoryName,
            })
          }
        />
      ))}
    </OverflowMenu>
  );
};

export default Actions;
