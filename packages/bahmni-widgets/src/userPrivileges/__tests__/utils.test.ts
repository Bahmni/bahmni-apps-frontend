import type { UserPrivilege } from '@bahmni/services';
import { filterByRequiredPrivilege } from '../utils';

describe('filterByRequiredPrivilege', () => {
  const privileges = [{ name: 'Cancel Order' }] as UserPrivilege[];

  it('keeps the items the user holds a privilege for, and those needing none', () => {
    const cancel = { type: 'cancel', requiredPrivilege: ['Cancel Order'] };
    const other = { type: 'other', requiredPrivilege: ['Other Privilege'] };
    const open = { type: 'open' };

    expect(
      filterByRequiredPrivilege([cancel, other, open], privileges),
    ).toEqual([cancel, open]);
  });

  it('returns nothing when there are no items', () => {
    expect(filterByRequiredPrivilege(undefined, null)).toEqual([]);
  });
});
