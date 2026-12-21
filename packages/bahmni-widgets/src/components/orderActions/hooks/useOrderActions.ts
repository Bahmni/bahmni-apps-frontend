import { hasPrivilege } from '@bahmni/services';
import { useContext, useMemo } from 'react';
import { UserPrivilegeContext } from '../../../userPrivileges/UserPrivilegeContext';
import type { OrderAction } from '../models';

export const useOrderActions = (config?: Record<string, unknown>) => {
  const userPrivileges = useContext(UserPrivilegeContext)?.userPrivileges;
  const configActions = config?.actions as OrderAction[] | undefined;
  const permittedActions = useMemo(
    () =>
      (configActions ?? []).filter((action) =>
        hasPrivilege(userPrivileges ?? null, action.requiredPrivilege),
      ),
    [configActions, userPrivileges],
  );
  return { permittedActions, hasActions: permittedActions.length > 0 };
};
