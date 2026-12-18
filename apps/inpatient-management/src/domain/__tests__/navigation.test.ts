import { getSelectedTabId, isSafeNavigationTarget } from '../navigation';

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
  ])('BM-SHELL-21: open-redirect guard for %s is %s', (target, expected) => {
    expect(isSafeNavigationTarget(target, origin)).toBe(expected);
  });
});
