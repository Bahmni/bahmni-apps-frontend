import { hasPrivilege, type UserPrivilege } from '@bahmni/services';

export const filterByRequiredPrivilege = <
  T extends { requiredPrivilege?: string | string[] },
>(
  items: T[] | undefined,
  userPrivileges: UserPrivilege[] | null,
): T[] =>
  (items ?? []).filter((item) =>
    hasPrivilege(userPrivileges, item.requiredPrivilege),
  );
