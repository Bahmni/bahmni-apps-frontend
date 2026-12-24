import {
  getAdmissionLocations,
  getAdmissionLocationDetail,
  getBedById,
  getBedsByPatient,
} from '@bahmni/services';
import { screen } from '@testing-library/react';
import { axe } from 'jest-axe';
import {
  toWardEntries,
  toDetailResponse,
} from '../../../domain/__tests__/apiFixtures';
import {
  BEDS,
  GENERAL,
  WARDS,
  failedRequest,
  layout,
  renderWardView,
} from './wardViewFixtures';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getAdmissionLocations: jest.fn(),
  getAdmissionLocationDetail: jest.fn(),
  getBedById: jest.fn(),
  getBedsByPatient: jest.fn(),
}));

const mockGetWards = getAdmissionLocations as jest.Mock;
const mockGetDetail = getAdmissionLocationDetail as jest.Mock;
const mockGetBed = getBedById as jest.Mock;
const mockGetPatientBed = getBedsByPatient as jest.Mock;

beforeEach(() => {
  mockGetWards.mockResolvedValue(toWardEntries(WARDS));
  mockGetDetail.mockResolvedValue(toDetailResponse(GENERAL));
  mockGetBed.mockReset();
  mockGetPatientBed.mockReset();
});

afterEach(() => {
  mockGetWards.mockReset();
  mockGetDetail.mockReset();
});

const SKELETON_TEST_ID = /^ward-skeleton-.+-test-id$/;
const SERVER_TEXT =
  'The server could not complete the request. Please try again.';
const FORBIDDEN_TEXT =
  'You do not have permission to view this information. Contact your administrator.';
const NO_ROOMS = layout('W-GEN', 'General Ward', []);

describe('WardView: accessibility of every state', () => {
  it.each([
    [
      'loading',
      async () => mockGetWards.mockReturnValue(new Promise(() => undefined)),
      SKELETON_TEST_ID,
    ],
    [
      'no ward chosen',
      async () => undefined,
      'Select a ward to see its rooms.',
    ],
    [
      'no wards',
      async () => mockGetWards.mockResolvedValue([]),
      'No wards are available.',
    ],
    [
      'ward without rooms',
      async () => mockGetDetail.mockResolvedValue(toDetailResponse(NO_ROOMS)),
      'This ward has no rooms with beds.',
    ],
    ['unknown ward', async () => undefined, 'The selected ward was not found.'],
    [
      'unknown room',
      async () => undefined,
      'The selected room was not found in this ward.',
    ],
    [
      'forbidden',
      async () => mockGetWards.mockRejectedValue(failedRequest(403)),
      FORBIDDEN_TEXT,
    ],
    [
      'error',
      async () => mockGetDetail.mockRejectedValue(failedRequest(500)),
      SERVER_TEXT,
    ],
    ['success', async () => undefined, 'General Ward Room-1'],
  ])(
    'BM-WARD-32: the %s state has no accessibility violations',
    async (state, arrange, marker) => {
      await arrange();
      const urls: Record<string, string> = {
        'no ward chosen': BEDS,
        'ward without rooms': `${BEDS}?ward=W-GEN`,
        'unknown ward': `${BEDS}?ward=unknown-uuid`,
        'unknown room': `${BEDS}?ward=W-GEN&room=Nope`,
        error: `${BEDS}?ward=W-GEN`,
        success: `${BEDS}?ward=W-GEN&room=General+Ward+Room-1`,
      };
      const { container } = renderWardView(urls[state] ?? BEDS);

      if (marker === SKELETON_TEST_ID) {
        await screen.findAllByTestId(marker);
      } else if (state === 'success') {
        // The room button's name includes its bed counts, so match on a part of the name (a function matcher, which
        // it.each cannot get wrong the way a built RegExp could).
        const roomName = typeof marker === 'string' ? marker : marker.source;
        await screen.findByRole('button', {
          name: (accessibleName: string) => accessibleName.includes(roomName),
        });
      } else {
        await screen.findByText(marker);
      }

      expect(await axe(container)).toHaveNoViolations();
    },
  );
});
