import {
  getAdmissionLocations,
  getAdmissionLocationDetail,
  getBedById,
  getBedsByPatient,
} from '@bahmni/services';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from 'i18next';
import esTranslations from '../../../../public/locales/locale_es.json';
import { BAHMNI_INPATIENT_MANAGEMENT_NAMESPACE } from '../../../constants/app';
import {
  toWardEntries,
  toDetailResponse,
} from '../../../domain/__tests__/apiFixtures';
import {
  BEDS,
  GENERAL,
  WARDS,
  available,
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

describe('WardView: keyboard, names and language', () => {
  it('DEF-WARD-05 / BM-WARD-30: Tab visits the ward buttons then the room buttons, Enter and Space select, and focus stays on the activated button after the data reloads', async () => {
    const user = userEvent.setup();
    mockGetDetail.mockResolvedValue(
      toDetailResponse(
        layout('W-GEN', 'General Ward', [
          { room: 'Room-1', statuses: available(2) },
          { room: 'Room-2', statuses: available(2) },
        ]),
      ),
    );
    const { client } = renderWardView(`${BEDS}?ward=W-GEN`);
    await screen.findByRole('button', { name: /^Room-2,/ });

    await user.tab();
    expect(screen.getByRole('button', { name: 'Emergency' })).toHaveFocus();
    await user.tab();
    await user.tab();
    expect(
      screen.getByRole('button', { name: 'Pediatric Ward' }),
    ).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: /^Room-1,/ })).toHaveFocus();

    await user.keyboard('{Enter}');
    const roomOne = screen.getByRole('button', { name: /^Room-1,/ });
    expect(roomOne).toHaveAttribute('aria-pressed', 'true');
    expect(roomOne).toHaveFocus();

    await act(() =>
      client.invalidateQueries({ queryKey: ['inpatient', 'ward'] }),
    );
    await waitFor(() => expect(mockGetDetail).toHaveBeenCalledTimes(2));
    expect(screen.getByRole('button', { name: /^Room-1,/ })).toHaveFocus();

    await user.tab();
    expect(screen.getByRole('button', { name: /^Room-2,/ })).toHaveFocus();
    await user.keyboard(' ');
    expect(screen.getByRole('button', { name: /^Room-2,/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('BM-WARD-31: the accessible name of a room reads the singular for one bed', async () => {
    mockGetDetail.mockResolvedValue(
      toDetailResponse(
        layout('W-GEN', 'General Ward', [
          { room: 'Solo', statuses: ['OCCUPIED'] },
        ]),
      ),
    );
    renderWardView(`${BEDS}?ward=W-GEN`);

    expect(
      await screen.findByRole('button', {
        name: 'Solo, 1 bed, 0 available, 1 occupied',
      }),
    ).toBeInTheDocument();
  });

  describe('Spanish', () => {
    beforeAll(async () => {
      i18n.addResourceBundle(
        'es',
        BAHMNI_INPATIENT_MANAGEMENT_NAMESPACE,
        esTranslations,
      );
      await i18n.changeLanguage('es');
    });
    afterAll(async () => {
      await i18n.changeLanguage('en');
    });

    it('BM-WARD-38: the heading, the counts, the group names, the room name and the prompt render in Spanish', async () => {
      renderWardView(`${BEDS}?ward=W-GEN`);

      expect(
        await screen.findByRole('heading', { name: 'Vista de sala' }),
      ).toBeInTheDocument();
      expect(
        await screen.findByRole('group', { name: 'Salas' }),
      ).toBeInTheDocument();
      expect(
        await screen.findByRole('group', { name: 'Habitaciones' }),
      ).toBeInTheDocument();
      const totals = screen.getByRole('group', { name: 'Totales de la sala' });
      expect(totals).toHaveTextContent(/Total de camas\s+5/);
      expect(totals).toHaveTextContent(/5\s+Disponible/);
      expect(totals).toHaveTextContent(/0\s+Ocupada/);
      expect(
        screen.getByRole('button', {
          name: 'General Ward Room-1, 5 camas, 5 disponibles, 0 ocupadas',
        }),
      ).toBeInTheDocument();
      expect(
        screen.getByText('Seleccione una habitación para ver sus camas.'),
      ).toBeInTheDocument();
    });
  });
});
