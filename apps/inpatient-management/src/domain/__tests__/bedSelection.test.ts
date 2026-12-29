import {
  getBedSelectionOutcome,
  getWardManagementMode,
  resolveSelectedBedId,
  type BedSelectionInput,
} from '../bedSelection';

const SEARCH = '?ward=W&room=R';
const occupant = (uuid: string) => ({
  uuid,
  identifier: `ID-${uuid}`,
  name: `Name ${uuid}`,
  gender: 'F',
  age: 30,
});

const click = (
  overrides: Partial<BedSelectionInput> & Pick<BedSelectionInput, 'bed'>,
) =>
  getBedSelectionOutcome({
    mode: 'none',
    currentBedId: null,
    currentPatientUuid: '',
    currentPathBedId: null,
    currentSearch: SEARCH,
    ...overrides,
  });

const available = (bedId: number) => ({
  bedId,
  status: 'AVAILABLE' as const,
  patient: null,
});
const occupied = (
  bedId: number,
  patient: ReturnType<typeof occupant> | null,
) => ({
  bedId,
  status: 'OCCUPIED' as const,
  patient,
});

describe('getWardManagementMode', () => {
  it.each([
    [{ bedId: '9' }, 'bed'],
    [{ patientUuid: 'P1' }, 'patient'],
    [{}, 'none'],
  ] as const)('%j gives %s', (params, mode) => {
    expect(getWardManagementMode(params)).toBe(mode);
  });
});

describe('getBedSelectionOutcome', () => {
  it('BM-BED-10, BM-BED-11: without patient context a click pushes the bed route keeping ward and room, AVAILABLE or OCCUPIED alike', () => {
    expect(click({ bed: available(5) })).toEqual({
      selectedBedId: 5,
      navigateTo: '/ward-management/beds/bed/5?ward=W&room=R',
      replace: false,
    });
    expect(click({ bed: occupied(8, occupant('P2')) }).navigateTo).toBe(
      '/ward-management/beds/bed/8?ward=W&room=R',
    );
  });

  it('BM-BED-12: on the bed route the bed already in the path is a no-op; another bed pushes and drops a bed param', () => {
    const base = {
      mode: 'bed' as const,
      currentBedId: 5,
      currentPathBedId: 5,
      currentSearch: `${SEARCH}&bed=7`,
    };
    expect(click({ ...base, bed: available(5) }).navigateTo).toBeNull();
    expect(click({ ...base, bed: available(6) })).toEqual({
      selectedBedId: 6,
      navigateTo: '/ward-management/beds/bed/6?ward=W&room=R',
      replace: false,
    });
  });

  it('DEF-BED-02, BM-BED-13: in patient context an AVAILABLE bed is carried as ?bed= with a replace', () => {
    const patient = { mode: 'patient' as const, currentPatientUuid: 'P1' };
    expect(click({ ...patient, bed: available(7) })).toEqual({
      selectedBedId: 7,
      navigateTo: '/ward-management/beds/patient/P1?ward=W&room=R&bed=7',
      replace: true,
    });
    expect(
      click({
        ...patient,
        currentSearch: `${SEARCH}&bed=3`,
        bed: available(7),
      }).navigateTo,
    ).toBe('/ward-management/beds/patient/P1?ward=W&room=R&bed=7');
  });

  it('BM-BED-14: an OCCUPIED bed of another patient pushes that patient route without bed, keeping ward and room', () => {
    expect(
      click({
        mode: 'patient',
        currentPatientUuid: 'P1',
        currentSearch: `${SEARCH}&bed=7`,
        bed: occupied(8, occupant('P2')),
      }),
    ).toEqual({
      selectedBedId: 8,
      navigateTo: '/ward-management/beds/patient/P2?ward=W&room=R',
      replace: false,
    });
  });

  it('BM-BED-15: an OCCUPIED bed without a patient sets bed= and never navigates to a patient', () => {
    expect(
      click({
        mode: 'patient',
        currentPatientUuid: 'P1',
        bed: occupied(9, null),
      }),
    ).toEqual({
      selectedBedId: 9,
      navigateTo: '/ward-management/beds/patient/P1?ward=W&room=R&bed=9',
      replace: true,
    });
  });

  it('BM-BED-55: clicking the patient own bed removes bed (derived selection); nothing changes when bed is already absent', () => {
    const own = {
      mode: 'patient' as const,
      currentPatientUuid: 'P1',
      currentBedId: 2,
    };
    expect(
      click({
        ...own,
        currentSearch: `${SEARCH}&bed=7`,
        bed: occupied(2, occupant('P1')),
      }),
    ).toEqual({
      selectedBedId: 2,
      navigateTo: '/ward-management/beds/patient/P1?ward=W&room=R',
      replace: true,
    });
    expect(
      click({ ...own, bed: occupied(2, occupant('P1')) }).navigateTo,
    ).toBeNull();
  });

  it('a patient click with the same bed param already in the URL changes nothing', () => {
    expect(
      click({
        mode: 'patient',
        currentPatientUuid: 'P1',
        currentSearch: `${SEARCH}&bed=7`,
        bed: available(7),
      }).navigateTo,
    ).toBeNull();
  });
});

describe('resolveSelectedBedId', () => {
  const roomBedIds = new Set([2, 7, 9]);
  const base = {
    mode: 'patient' as const,
    pathBedId: null,
    bedParam: null,
    currentBedId: null,
    roomBedIds,
  };

  it('FR-BED-006: on the bed route the path bed is selected when it is in the room', () => {
    expect(resolveSelectedBedId({ ...base, mode: 'bed', pathBedId: 9 })).toBe(
      9,
    );
  });

  it('FR-BED-027: on the bed route a path bed outside the room selects nothing', () => {
    expect(
      resolveSelectedBedId({ ...base, mode: 'bed', pathBedId: 30 }),
    ).toBeNull();
  });

  it('FR-BED-006: the own bed is selected whenever it is displayed and not when another room is shown', () => {
    expect(resolveSelectedBedId({ ...base, currentBedId: 2 })).toBe(2);
    expect(
      resolveSelectedBedId({
        ...base,
        currentBedId: 2,
        roomBedIds: new Set([40, 41]),
      }),
    ).toBeNull();
  });

  it('FR-BED-006: a valid bed param in the room wins over the own bed', () => {
    expect(
      resolveSelectedBedId({ ...base, bedParam: 7, currentBedId: 2 }),
    ).toBe(7);
  });

  it('BM-BED-53: an invalid parsed param (null) or one outside the room is ignored and the own bed is used', () => {
    expect(
      resolveSelectedBedId({ ...base, bedParam: null, currentBedId: 2 }),
    ).toBe(2);
    expect(
      resolveSelectedBedId({ ...base, bedParam: 55, currentBedId: 2 }),
    ).toBe(2);
    expect(resolveSelectedBedId({ ...base, bedParam: 55 })).toBeNull();
  });

  it('BM-BED-54: the path bed wins over bed=7 on the bed route and /beds ignores the bed param', () => {
    expect(
      resolveSelectedBedId({
        ...base,
        mode: 'bed',
        pathBedId: 9,
        bedParam: 7,
      }),
    ).toBe(9);
    expect(
      resolveSelectedBedId({ ...base, mode: 'none', bedParam: 7 }),
    ).toBeNull();
  });
});
