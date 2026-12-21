import { useUserPrivilege } from '@bahmni/widgets';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { visitSummaryFixture } from '../../domain/__tests__/admitFixtures';
import { useActiveVisit } from '../useActiveVisit';
import { useAdtActionState } from '../useAdtActionState';
import { usePatientBed } from '../usePatientBed';
import { usePatientDemographics } from '../usePatientDemographics';
import { useSelectedTargetBed } from '../useSelectedTargetBed';

jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  useUserPrivilege: jest.fn(),
}));
jest.mock('../useActiveVisit');
jest.mock('../usePatientBed');
jest.mock('../usePatientDemographics');
jest.mock('../useSelectedTargetBed');

const mockPrivileges = useUserPrivilege as jest.Mock;
const mockVisit = useActiveVisit as jest.Mock;
const mockPatientBed = usePatientBed as jest.Mock;
const mockDemographics = usePatientDemographics as jest.Mock;
const mockSelected = useSelectedTargetBed as jest.Mock;

const ALL_PRIVILEGES = [
  { name: 'Assign Beds' },
  { name: 'Edit Admission Locations' },
  { name: 'Edit Encounters' },
];

const arrange = ({
  privileges = ALL_PRIVILEGES,
  visit = { isSuccess: true, isError: false, data: visitSummaryFixture() },
  patientBed = { isSuccess: true, data: null },
  demographics = {
    isSuccess: true,
    data: { fullName: 'Jane', identifier: 'X1' },
  },
  selectedBed = { bedId: 8 },
}: Record<string, unknown> = {}) => {
  mockPrivileges.mockReturnValue({ userPrivileges: privileges });
  mockVisit.mockReturnValue({ refetch: jest.fn(), ...(visit as object) });
  mockPatientBed.mockReturnValue(patientBed);
  mockDemographics.mockReturnValue(demographics);
  mockSelected.mockReturnValue({ selectedBed });
};

const render = (hasPendingAssignment = false) =>
  renderHook(() => useAdtActionState('p1', hasPendingAssignment), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={new QueryClient()}>
        {children}
      </QueryClientProvider>
    ),
  });

beforeEach(() => jest.resetAllMocks());

describe('useAdtActionState', () => {
  it('BM-ADMIT-05, FR-ADMIT-001: all ADT buttons stay disabled until the patient and the patient-bed lookup are loaded', () => {
    arrange({ patientBed: { isSuccess: false, data: undefined } });
    expect(render().result.current.controls.enabled).toBe(false);

    arrange({ demographics: { isSuccess: false, data: undefined } });
    expect(render().result.current.controls.enabled).toBe(false);

    arrange();
    expect(render().result.current.controls.enabled).toBe(true);
  });

  it.each([
    ['Assign Beds', ['Edit Admission Locations', 'Edit Encounters']],
    ['Edit Admission Locations', ['Assign Beds', 'Edit Encounters']],
    ['Edit Encounters', ['Assign Beds', 'Edit Admission Locations']],
  ])(
    'DEF-ADMIT-09: a user without %s cannot start an admission, whichever of the three write privileges is the missing one',
    (_missing, held) => {
      arrange({ privileges: held.map((name) => ({ name })) });

      expect(render().result.current.controls.enabled).toBe(false);
    },
  );
});
