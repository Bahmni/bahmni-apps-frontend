import {
  assignBedTag,
  getBedTags,
  unassignBedTag,
  type UserPrivilege,
} from '@bahmni/services';
import { screen } from '@testing-library/react';
import type { Mock as JestMock } from 'jest-mock';
import {
  EDIT_BED_TAGS_PRIVILEGE,
  GET_BED_TAGS_PRIVILEGE,
  GET_BEDS_PRIVILEGE,
} from '../../constants/app';
import { buildBedsPath } from '../../constants/routes';
import { toDetailResponse } from '../../domain/__tests__/apiFixtures';
import { toAppPath } from '../../domain/navigation';
import type { BedTag, BedTagMap } from '../../types/bedTag';
import { availableBed, occupiedBed } from './bedPageFixtures';
import {
  arrangeBedServices,
  mockDetail,
  mockPrivileges,
  P1,
  SCOPE,
} from './bedPageServices';

/** A module mock whose answers each test arranges (the `jest` namespace is not available to the lib typecheck). */
type Mock = JestMock<(...args: never[]) => Promise<unknown>>;
const asMock = (fn: unknown): Mock => fn as Mock;

export const mockGetBedTags = asMock(getBedTags);
export const mockAssignTag = asMock(assignBedTag);
export const mockUnassignTag = asMock(unassignBedTag);

// Fixtures of the legacy Jasmine spec (editTagsController.spec.js) plus the LIVE tags of round 3.
export const LOST: BedTag = { id: 1, uuid: 'uuid-lost', name: 'Lost' };
export const ISOLATION: BedTag = {
  id: 2,
  uuid: 'uuid-isolation',
  name: 'Isolation',
};
export const STRICT: BedTag = {
  id: 3,
  uuid: 'uuid-strict',
  name: 'Strict Isolation',
};
export const OXYGEN: BedTag = { id: 4, uuid: 'uuid-oxygen', name: 'Oxygen' };
export const MASTER_TAGS: BedTag[] = [ISOLATION, LOST, OXYGEN, STRICT];

export const mapOf = (tag: BedTag): BedTagMap => ({
  uuid: `map-${tag.uuid}`,
  bedTag: tag,
});

const privilege = (name: string): UserPrivilege => ({ uuid: name, name });
export const privileges = (
  ...names: string[]
): { userPrivileges: UserPrivilege[] } => ({
  userPrivileges: names.map(privilege),
});
export const ALL_TAG_PRIVILEGES = [
  EDIT_BED_TAGS_PRIVILEGE,
  GET_BED_TAGS_PRIVILEGE,
  GET_BEDS_PRIVILEGE,
];

export const bedUrl = (bedId: number): string =>
  `${toAppPath(buildBedsPath({ bedId }))}${SCOPE}`;

/** The tag maps the ward layout reports for bed G1; a test changes them to model what the server holds now. */
export interface WardTagState {
  maps: BedTagMap[] | null;
}

interface ArrangeOptions {
  maps?: BedTagMap[] | null;
  tags?: BedTag[];
  userPrivileges?: string[];
}

/**
 * Default answers for the tag editor on the bed route: General Ward / Room-1 with bed G1 (tagged as `maps`), G2
 * occupied by P1 and G7; the master tags; a user holding the given privileges (all three by default).
 */
export const arrangeBedTags = ({
  maps = [],
  tags = MASTER_TAGS,
  userPrivileges = ALL_TAG_PRIVILEGES,
}: ArrangeOptions = {}): WardTagState => {
  arrangeBedServices();
  const state: WardTagState = { maps };
  const baseDetail = mockDetail.getMockImplementation() as (
    uuid: string,
  ) => Promise<unknown>;
  mockDetail.mockImplementation((uuid: string) =>
    uuid === 'W-GEN'
      ? Promise.resolve(
          toDetailResponse({
            uuid: 'W-GEN',
            name: 'General Ward',
            totalBeds: 3,
            occupiedBeds: 1,
            bedLayouts: [
              availableBed(1, {
                roomName: 'Room-1',
                // `null` is what the server sends for an empty cell; the mapper turns it into [].
                bedTagMaps: state.maps as BedTagMap[],
              }),
              occupiedBed(2, P1, { roomName: 'Room-1' }),
              availableBed(7, { roomName: 'Room-1' }),
            ],
          }),
        )
      : baseDetail(uuid),
  );
  mockGetBedTags.mockReset();
  mockGetBedTags.mockResolvedValue(tags);
  mockPrivileges.mockReturnValue(privileges(...userPrivileges));
  return state;
};

/** A rejection shaped like the shared client's (`new Error(message, { cause: axiosError })`). */
export const failure = (
  status: number,
  message = 'The server encountered an error.',
): Error =>
  Object.assign(new Error(message), {
    cause: {
      isAxiosError: true,
      response: { status, data: { error: { message } } },
    },
  });

/** The Edit control of bed G1 in the Bed Details panel. */
export const editButton = (): Promise<HTMLElement> =>
  screen.findByRole('button', { name: 'Edit tags for bed G1' });

/** The value cell of the "Tags:" row of the Bed Details panel. */
export const tagsRow = (): HTMLElement =>
  screen.getByText('Tags:').nextElementSibling as HTMLElement;
