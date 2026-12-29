import { buildBedsPath } from '../routes';

describe('buildBedsPath', () => {
  it('FR-SHELL-025: returns the beds list path, without a question mark, when there are no arguments or an empty query', () => {
    expect(buildBedsPath()).toBe('/ward-management/beds');
    expect(buildBedsPath({})).toBe('/ward-management/beds');
    expect(buildBedsPath({ search: new URLSearchParams() })).toBe(
      '/ward-management/beds',
    );
  });

  it('FR-SHELL-025: builds the bed route from a bed id', () => {
    expect(buildBedsPath({ bedId: 9 })).toBe('/ward-management/beds/bed/9');
    expect(buildBedsPath({ bedId: 'a b' })).toBe(
      '/ward-management/beds/bed/a%20b',
    );
  });

  it('FR-SHELL-025: builds the patient route from a patient uuid', () => {
    expect(buildBedsPath({ patientUuid: 'abc-uuid' })).toBe(
      '/ward-management/beds/patient/abc-uuid',
    );
  });

  it('FR-SHELL-025: the bed id wins when both a bed id and a patient uuid are given', () => {
    expect(buildBedsPath({ bedId: 3, patientUuid: 'p' })).toBe(
      '/ward-management/beds/bed/3',
    );
  });

  it('FR-SHELL-007: carries ward and room as URL-encoded search params', () => {
    expect(buildBedsPath({ wardUuid: 'W1', roomName: 'Room 1/A' })).toBe(
      '/ward-management/beds?ward=W1&room=Room+1%2FA',
    );
  });

  it('FR-SHELL-025: carries unrelated search params through and lets ward/room override', () => {
    const search = new URLSearchParams('foo=1&ward=OLD');

    expect(buildBedsPath({ wardUuid: 'W2', search })).toBe(
      '/ward-management/beds?foo=1&ward=W2',
    );
    expect(search.get('ward')).toBe('OLD');
  });
});
