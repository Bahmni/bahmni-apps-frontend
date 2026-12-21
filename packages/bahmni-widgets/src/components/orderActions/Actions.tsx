import { OverflowMenu, OverflowMenuItem } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import type { ServiceRequest } from 'fhir/r4';
import React from 'react';
import { handleOrderAction } from './actionHandlers';
import type { OrderAction } from './models';

interface ActionsProps {
  actions: OrderAction[];
  orderId: string;
  serviceRequest?: ServiceRequest;
  categoryName: string;
}

const Actions: React.FC<ActionsProps> = ({
  actions,
  orderId,
  serviceRequest,
  categoryName,
}) => {
  const { t } = useTranslation();

  if (actions.length === 0) return null;

  return (
    <OverflowMenu
      id={`${orderId}-actions-menu`}
      testId={`${orderId}-actions-menu`}
      aria-label={t('ORDER_ACTIONS_MENU_LABEL')}
      flipped
      size="sm"
    >
      {actions.map((action) => (
        <OverflowMenuItem
          id={`${orderId}-action-${action.type}`}
          testId={`${orderId}-action-${action.type}`}
          key={action.type}
          itemText={t(action.label)}
          isDelete={false}
          onClick={() =>
            handleOrderAction(action, serviceRequest, categoryName)
          }
        />
      ))}
    </OverflowMenu>
  );
};

export default Actions;
