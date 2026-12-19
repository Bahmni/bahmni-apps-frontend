import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { subDays, subMonths } from 'date-fns';
import { setTestLanguage } from '../../../pages/__tests__/bedPageFixtures';
import {
  arrangePanelServices,
  demographics,
  mockDemographics,
  patientUrl,
  renderPanel,
  valueOf,
} from './panelFixtures';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getFormattedPatientById: jest.fn(),
}));
jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  useUserPrivilege: jest.fn(),
}));
jest.mock('../../../services/ward', () => ({
  getAdmissionLocations: jest.fn(),
  getAdmissionLocationDetail: jest.fn(),
}));
jest.mock('../../../services/bed', () => ({
  getBedDetails: jest.fn(),
  getBedByPatient: jest.fn(),
}));

beforeEach(arrangePanelServices);
afterEach(async () => {
  jest.clearAllMocks();
  await setTestLanguage('en');
});

describe('BedDetailsPanel patient values', () => {
  it('DEF-BED-14, BM-BED-51: the id and name are plain text without a dashboard callback; with one they are keyboard buttons whose name ends with "Opens in a new tab" (es: "Se abre en una pestaña nueva")', async () => {
    const plain = renderPanel(patientUrl());
    await screen.findByText('Jane Doe');
    expect(screen.queryByRole('button', { name: /ABC100001/ })).toBeNull();
    plain.unmount();

    const onOpen = jest.fn();
    const linked = renderPanel(patientUrl(), {
      onOpenPatientDashboard: onOpen,
    });
    const idButton = await screen.findByRole('button', {
      name: 'ABC100001 Opens in a new tab',
    });
    idButton.focus();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard(' ');
    expect(onOpen).toHaveBeenCalledTimes(2);
    expect(
      screen.getByRole('button', { name: 'Jane Doe Opens in a new tab' }),
    ).toBeInTheDocument();
    linked.unmount();

    await setTestLanguage('es');
    renderPanel(patientUrl(), { onOpenPatientDashboard: onOpen });
    expect(
      await screen.findByRole('button', {
        name: 'ABC100001 Se abre en una pestaña nueva',
      }),
    ).toBeInTheDocument();
  });

  it('DEF-BED-13, BM-BED-59: age is written with unit words in en and es, never as raw keys', async () => {
    const age = async (birthDate: Date, label = 'Age:') => {
      mockDemographics.mockResolvedValue(
        demographics({ birthDate: birthDate.toISOString().slice(0, 10) }),
      );
      const view = renderPanel(patientUrl());
      await screen.findByText('Jane Doe');
      const text = valueOf(label).textContent ?? '';
      view.unmount();
      return text;
    };

    expect(await age(subDays(new Date(), 45))).toBe('45 days');
    expect(await age(subDays(new Date(), 1))).toBe('1 day');
    expect(await age(subMonths(new Date(), 14))).toMatch(/^1 year 2 months/);

    await setTestLanguage('es');
    expect(await age(subDays(new Date(), 45), 'Edad:')).toBe('45 días');
    expect(await age(subDays(new Date(), 1), 'Edad:')).toBe('1 día');
    expect(await age(subMonths(new Date(), 14), 'Edad:')).toMatch(
      /^1 año 2 meses/,
    );
  });
});
