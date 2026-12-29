import {
  getSelectedTabId,
  isSafeNavigationTarget,
  toAppPath,
  toRoutePath,
} from '../navigation';

describe('toAppPath / toRoutePath', () => {
  it.each([
    ['/', '/inpatient-management'],
    ['/ward-management/queues', '/inpatient-management/ward-management/queues'],
    [
      '/ward-management/beds/bed/9',
      '/inpatient-management/ward-management/beds/bed/9',
    ],
  ])('BM-SHELL-03: %s maps to the mounted path %s and back', (route, app) => {
    expect(toAppPath(route)).toBe(app);
    expect(toRoutePath(app)).toBe(route);
  });

  it('BM-SHELL-03: a pathname outside the mount is returned unchanged', () => {
    expect(toRoutePath('/other/place')).toBe('/other/place');
    expect(toRoutePath('/inpatient-managementX/ward-management')).toBe(
      '/inpatient-managementX/ward-management',
    );
  });
});

describe('getSelectedTabId', () => {
  it.each([
    ['/ward-management/queues', 'patient-queues'],
    ['/ward-management/queues/', 'patient-queues'],
    ['/ward-management/beds', 'bed-management'],
    ['/ward-management/beds/patient/P1', 'bed-management'],
    ['/', null],
    ['/ward-management', null],
    ['/ward-management/queuesX', null],
    ['/ward-management/bedsX', null],
  ])('FR-SHELL-010: %s selects %s', (pathname, expected) => {
    expect(getSelectedTabId(pathname)).toBe(expected);
  });
});

describe('isSafeNavigationTarget', () => {
  const origin = 'https://bahmni.example.org';

  it.each([
    ['/bahmni/bedmanagement/#/home/careViewDashboard', true],
    ['/relative/path', true],
    ['https://bahmni.example.org/bahmni/x', true],
    ['https://evil.com/x', false],
    ['javascript:void(0)', false],
    ['', false],
    ['relative/without/slash', false],
    // Browsers turn `\` into `/` (and drop tabs) before parsing, so these are protocol-relative and cross-origin.
    ['//evil.com/x', false],
    ['/\\evil.com', false],
    ['/\\/evil.com', false],
    ['/\t/evil.com', false],
  ])('BM-SHELL-21: open-redirect guard for %s is %s', (target, expected) => {
    expect(isSafeNavigationTarget(target, origin)).toBe(expected);
  });
});
