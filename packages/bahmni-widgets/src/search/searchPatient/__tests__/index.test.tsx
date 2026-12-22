import {
  getConfig,
  searchPatientByNameOrId,
  searchPatientByCustomAttribute,
  searchAppointmentsByAttribute,
} from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { format } from 'date-fns';
import i18n from 'i18next';
import { axe, toHaveNoViolations } from 'jest-axe';
import { MemoryRouter } from 'react-router';
import { useNotification } from '../../../notification';
import { useUserPrivilege } from '../../../userPrivileges/useUserPrivilege';
import {
  mockExtensionParams,
  mockSearchPatientConfig,
  mockSearchPatientData,
} from '../__mocks__/mocks';
import { SearchPatientConfig } from '../models';
import SearchPatient from '../SearchPatient';

expect.extend(toHaveNoViolations);

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getConfig: jest.fn(),
  searchPatientByNameOrId: jest.fn(),
  searchPatientByCustomAttribute: jest.fn(),
  searchAppointmentsByAttribute: jest.fn(),
}));
jest.mock('../../../notification');
jest.mock('../../../userPrivileges/useUserPrivilege');
jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useNavigate: jest.fn(() => jest.fn()),
}));

const mockAddNotification = jest.fn();

const BUTTON_TITLE = 'REGISTRATION_PATIENT_SEARCH_BUTTON_TITLE';
const SEARCH_PLACEHOLDER = 'REGISTRATION_PATIENT_SEARCH_INPUT_PLACEHOLDER';

describe('SearchPatient', () => {
  let queryClient: QueryClient;

  const renderSearchPatient = (
    config: SearchPatientConfig = mockSearchPatientConfig,
  ) => {
    (getConfig as jest.Mock).mockResolvedValue(config);
    return render(
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <SearchPatient extensionParams={mockExtensionParams} />
        </QueryClientProvider>
      </MemoryRouter>,
    );
  };

  beforeEach(() => {
    jest.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });
    (useNotification as jest.Mock).mockReturnValue({
      addNotification: mockAddNotification,
    });
    (useUserPrivilege as jest.Mock).mockReturnValue({
      userPrivileges: [],
    });
  });

  afterEach(() => {
    queryClient.clear();
  });

  it('should render the searchbar and the search button', async () => {
    renderSearchPatient();
    await waitFor(() => {
      expect(screen.getByTestId('search-patient-tile')).toBeInTheDocument();
    });
    expect(screen.getByTestId('search-patient-searchbar')).toBeInTheDocument();
    expect(screen.getByTestId('search-patient-searchbar')).toHaveAttribute(
      'placeholder',
      SEARCH_PLACEHOLDER,
    );
    expect(
      screen.getByTestId('search-patient-search-button'),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId('search-patient-search-button'),
    ).toHaveTextContent(BUTTON_TITLE);
    expect(screen.getByTestId('advance-search-input')).toBeInTheDocument();
    expect(screen.getByTestId('search-type-dropdown')).toBeInTheDocument();
    expect(screen.getByTestId('advance-search-button')).toBeInTheDocument();
    expect(screen.getByTestId('advance-search-button')).toHaveTextContent(
      BUTTON_TITLE,
    );
  });

  it('should not show results table before a search is performed', async () => {
    renderSearchPatient();
    await waitFor(() => {
      expect(screen.getByTestId('search-patient-tile')).toBeInTheDocument();
    });
    expect(screen.queryByTestId(/sortable-table-/)).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('patient-search-title'),
    ).not.toBeInTheDocument();
  });

  it.each([
    {
      description: 'clicking the search button',
      trigger: async () =>
        fireEvent.click(screen.getByTestId('search-patient-search-button')),
    },
    {
      description: 'pressing enter',
      trigger: async (searchInput: Element) => {
        searchInput.focus();
        await userEvent.keyboard('{enter}');
      },
    },
  ])(
    'should search for patient when name input has valid text by $description',
    async ({ trigger }) => {
      renderSearchPatient();
      await waitFor(() => {
        expect(screen.getByTestId('search-patient-tile')).toBeInTheDocument();
      });
      const searchInput = screen.getByPlaceholderText(SEARCH_PLACEHOLDER);

      (searchPatientByNameOrId as jest.Mock).mockResolvedValue({
        pageOfResults: [],
        totalCount: 0,
      });
      fireEvent.input(searchInput, { target: { value: 'new value' } });
      await trigger(searchInput);

      await waitFor(() => {
        expect(searchPatientByNameOrId).toHaveBeenCalledWith(
          'new value',
          expect.any(Array),
        );
      });
    },
  );

  it('should show results table after a successful search', async () => {
    renderSearchPatient();
    await waitFor(() => {
      expect(screen.getByTestId('search-patient-tile')).toBeInTheDocument();
    });
    const searchInput = screen.getByPlaceholderText(SEARCH_PLACEHOLDER);

    (searchPatientByNameOrId as jest.Mock).mockResolvedValue({
      pageOfResults: mockSearchPatientData,
      totalCount: mockSearchPatientData.length,
    });

    fireEvent.input(searchInput, { target: { value: 'Steffi' } });
    fireEvent.click(screen.getByTestId('search-patient-search-button'));

    await waitFor(() => {
      expect(screen.getByTestId('patient-search-title')).toBeInTheDocument();
    });
  });

  it('should show loading state in title while search is in progress', async () => {
    renderSearchPatient();
    await waitFor(() => {
      expect(screen.getByTestId('search-patient-tile')).toBeInTheDocument();
    });
    const searchInput = screen.getByPlaceholderText(SEARCH_PLACEHOLDER);

    (searchPatientByNameOrId as jest.Mock).mockReturnValue(
      new Promise(() => {}),
    );

    fireEvent.input(searchInput, { target: { value: 'John Doe' } });
    fireEvent.click(screen.getByTestId('search-patient-search-button'));

    await waitFor(() => {
      expect(
        screen.getByTestId('patient-search-title-loading'),
      ).toBeInTheDocument();
    });
  });

  it('should show error state in title when search fails', async () => {
    renderSearchPatient();
    await waitFor(() => {
      expect(screen.getByTestId('search-patient-tile')).toBeInTheDocument();
    });
    const searchInput = screen.getByPlaceholderText(SEARCH_PLACEHOLDER);

    (searchPatientByNameOrId as jest.Mock).mockRejectedValue(
      new Error('Login location is missing or invalid. Please reauthenticate.'),
    );

    fireEvent.input(searchInput, { target: { value: 'new value' } });
    fireEvent.click(screen.getByTestId('search-patient-search-button'));

    await waitFor(() => {
      expect(
        screen.getByTestId('patient-search-title-error'),
      ).toBeInTheDocument();
      expect(mockAddNotification).toHaveBeenCalledWith({
        type: 'error',
        title: 'ERROR_DEFAULT_TITLE',
        message: 'Login location is missing or invalid. Please reauthenticate.',
      });
    });
  });

  it('should render patient identifier as plain text when patientDetailUrl is an unsafe scheme', async () => {
    const patientDetailUrl = 'javascript:alert("XSS")';
    renderSearchPatient({ ...mockSearchPatientConfig, patientDetailUrl });
    await waitFor(() => {
      expect(screen.getByTestId('search-patient-tile')).toBeInTheDocument();
    });
    const searchInput = screen.getByPlaceholderText(SEARCH_PLACEHOLDER);

    (searchPatientByNameOrId as jest.Mock).mockResolvedValue({
      pageOfResults: mockSearchPatientData,
      totalCount: mockSearchPatientData.length,
    });

    fireEvent.input(searchInput, { target: { value: 'Steffi' } });
    fireEvent.click(screen.getByTestId('search-patient-search-button'));

    await waitFor(() => {
      const identifiers = screen.getAllByText('ABC200000');
      expect(identifiers.length).toBeGreaterThan(0);
      identifiers.forEach((el) => expect(el.tagName).not.toBe('A'));
    });
  });

  it.each([
    { element: 'a', patientDetailUrl: '#/patient/{{patientUuid}}/edit' },
    { element: 'link', patientDetailUrl: '/patient/{{patientUuid}}/edit' },
  ])(
    'should render patient identifier inside $element when patientDetailUrl is configured',
    async ({ patientDetailUrl }) => {
      const { container } = renderSearchPatient({
        ...mockSearchPatientConfig,
        patientDetailUrl,
      });
      await waitFor(() => {
        expect(screen.getByTestId('search-patient-tile')).toBeInTheDocument();
      });
      const searchInput = screen.getByPlaceholderText(SEARCH_PLACEHOLDER);

      (searchPatientByNameOrId as jest.Mock).mockResolvedValue({
        pageOfResults: mockSearchPatientData,
        totalCount: mockSearchPatientData.length,
      });

      fireEvent.input(searchInput, { target: { value: 'Steffi' } });
      fireEvent.click(screen.getByTestId('search-patient-search-button'));

      await waitFor(() => {
        expect(container.querySelectorAll('a').length).toBeGreaterThan(0);
      });
    },
  );

  it('should render patient identifier inside an anchor element when patientDetailUrl is configured', async () => {
    const { container } = renderSearchPatient({
      ...mockSearchPatientConfig,
      patientDetailUrl: '#/patient/{{patientUuid}}/edit',
    });
    await waitFor(() => {
      expect(screen.getByTestId('search-patient-tile')).toBeInTheDocument();
    });
    const searchInput = screen.getByPlaceholderText(SEARCH_PLACEHOLDER);

    (searchPatientByNameOrId as jest.Mock).mockResolvedValue({
      pageOfResults: mockSearchPatientData,
      totalCount: mockSearchPatientData.length,
    });

    fireEvent.input(searchInput, { target: { value: 'Steffi' } });
    fireEvent.click(screen.getByTestId('search-patient-search-button'));

    await waitFor(() => {
      expect(container.querySelectorAll('a').length).toBeGreaterThan(0);
    });
  });

  it.each([
    {
      description: 'clicking the search button',
      trigger: () =>
        fireEvent.click(screen.getByTestId('advance-search-button')),
    },
    {
      description: 'pressing enter',
      trigger: async (phoneSearchInput: Element) => {
        phoneSearchInput.focus();
        await userEvent.keyboard('{enter}');
      },
    },
  ])(
    'should search for patient when phone input has valid text by $description',
    async ({ trigger }) => {
      renderSearchPatient();
      await waitFor(() => {
        expect(screen.getByTestId('advance-search-input')).toBeInTheDocument();
      });
      const phoneSearchInput = screen.getByTestId('advance-search-input');

      (searchPatientByCustomAttribute as jest.Mock).mockResolvedValue({
        pageOfResults: [],
        totalCount: 0,
      });
      fireEvent.input(phoneSearchInput, { target: { value: '1234567890' } });
      await trigger(phoneSearchInput);

      await waitFor(() => {
        expect(searchPatientByCustomAttribute).toHaveBeenCalledTimes(1);
        expect(searchPatientByCustomAttribute).toHaveBeenCalledWith(
          '1234567890',
          expect.any(String),
          expect.any(Array),
          expect.any(Array),
          expect.any(Function),
        );
      });
    },
  );

  it.each([
    {
      description: 'name',
      buttonTestId: 'search-patient-search-button',
      mockFn: searchPatientByNameOrId,
    },
    {
      description: 'phone',
      buttonTestId: 'advance-search-button',
      mockFn: searchPatientByCustomAttribute,
    },
  ])(
    'should not search for patient when $description search input is empty',
    async ({ buttonTestId, mockFn }) => {
      renderSearchPatient();
      await waitFor(() => {
        expect(screen.getByTestId(buttonTestId)).toBeInTheDocument();
      });
      fireEvent.click(screen.getByTestId(buttonTestId));
      expect(mockFn).not.toHaveBeenCalled();
    },
  );

  it.each([
    {
      description: 'name',
      inputTestId: 'search-patient-searchbar',
      buttonTestId: 'search-patient-search-button',
      inputValue: 'new value',
      mockFn: searchPatientByNameOrId,
    },
    {
      description: 'phone',
      inputTestId: 'advance-search-input',
      buttonTestId: 'advance-search-button',
      inputValue: '1234567890',
      mockFn: searchPatientByCustomAttribute,
    },
  ])(
    'should disable $description search button when search call is happening',
    async ({ inputTestId, buttonTestId, inputValue, mockFn }) => {
      renderSearchPatient();
      await waitFor(() => {
        expect(screen.getByTestId(inputTestId)).toBeInTheDocument();
      });
      const input = screen.getByTestId(inputTestId);
      (mockFn as jest.Mock).mockReturnValue([]);

      fireEvent.input(input, { target: { value: inputValue } });
      fireEvent.click(screen.getByTestId(buttonTestId));
      await waitFor(() => {
        expect(screen.getByTestId(buttonTestId)).toBeDisabled();
      });
      await waitFor(() => {
        expect(screen.getByTestId(buttonTestId)).not.toBeDisabled();
      });
    },
  );

  it('should render phone validation error message when invalid characters are entered', async () => {
    renderSearchPatient();
    await waitFor(() => {
      expect(screen.getByTestId('advance-search-input')).toBeInTheDocument();
    });
    const phoneSearchInput = screen.getByTestId('advance-search-input');

    expect(
      screen.queryByTestId('field-validation-error'),
    ).not.toBeInTheDocument();

    fireEvent.input(phoneSearchInput, { target: { value: '123a' } });
    fireEvent.click(screen.getByTestId('advance-search-button'));

    expect(phoneSearchInput).toHaveValue('123a');
    await waitFor(() => {
      expect(screen.getByTestId('field-validation-error')).toBeInTheDocument();
      expect(screen.getByTestId('field-validation-error')).toHaveTextContent(
        'PHONE_NUMBER_VALIDATION_ERROR',
      );
    });
    expect(searchPatientByCustomAttribute).not.toHaveBeenCalled();
  });

  it.each([
    { description: 'only numeric characters', value: '1234567890' },
    { description: 'country code prefix', value: '+911234567890' },
  ])(
    'should not render phone validation error message when entered with $description',
    async ({ value }) => {
      renderSearchPatient();
      await waitFor(() => {
        expect(screen.getByTestId('advance-search-input')).toBeInTheDocument();
      });
      const phoneSearchInput = screen.getByTestId('advance-search-input');

      fireEvent.input(phoneSearchInput, { target: { value } });

      expect(
        screen.queryByTestId('field-validation-error'),
      ).not.toBeInTheDocument();
      expect(phoneSearchInput).toHaveValue(value);
    },
  );

  it.each([
    {
      description: 'name input when typing in phone field',
      firstInputTestId: 'search-patient-searchbar',
      firstInputValue: 'John Doe',
      secondInputTestId: 'advance-search-input',
      secondInputValue: '1234567890',
    },
    {
      description: 'phone input when typing in name field',
      firstInputTestId: 'advance-search-input',
      firstInputValue: '123a',
      secondInputTestId: 'search-patient-searchbar',
      secondInputValue: 'John Doe',
    },
  ])(
    'should clear $description',
    async ({
      firstInputTestId,
      firstInputValue,
      secondInputTestId,
      secondInputValue,
    }) => {
      renderSearchPatient();
      await waitFor(() => {
        expect(screen.getByTestId(firstInputTestId)).toBeInTheDocument();
      });
      const firstInput = screen.getByTestId(firstInputTestId);
      const secondInput = screen.getByTestId(secondInputTestId);

      fireEvent.input(firstInput, { target: { value: firstInputValue } });
      expect(firstInput).toHaveValue(firstInputValue);

      fireEvent.input(secondInput, { target: { value: secondInputValue } });
      expect(firstInput).toHaveValue('');
      expect(secondInput).toHaveValue(secondInputValue);
    },
  );

  it('should search by email when email is selected from dropdown', async () => {
    renderSearchPatient();
    await waitFor(() => {
      expect(screen.getByTestId('search-patient-tile')).toBeInTheDocument();
    });

    const dropdownButton = screen.getByRole('combobox', {
      name: /PATIENT_SEARCH_ATTRIBUTE_SELECTOR/,
    });

    await userEvent.click(dropdownButton);

    const emailOption = await screen.findByText(
      'REGISTRATION_PATIENT_SEARCH_DROPDOWN_EMAIL',
    );
    await userEvent.click(emailOption);

    const customSearchInput = screen.getByTestId('advance-search-input');
    await userEvent.type(customSearchInput, 'test@example.com');

    (searchPatientByCustomAttribute as jest.Mock).mockResolvedValue({
      pageOfResults: [],
      totalCount: 0,
    });

    const customSearchButton = screen.getByTestId('advance-search-button');
    await userEvent.click(customSearchButton);

    expect(searchPatientByCustomAttribute).toHaveBeenCalledTimes(1);
    expect(searchPatientByCustomAttribute).toHaveBeenCalledWith(
      'test@example.com',
      'person',
      ['email'],
      expect.any(Array),
      expect.any(Function),
    );
  });

  it('should preserve order of search fields from config', async () => {
    const orderedConfig: SearchPatientConfig = {
      searchFields: [
        {
          translationKey: 'REGISTRATION_PATIENT_SEARCH_DROPDOWN_PHONE_NUMBER',
          fields: ['phoneNumber', 'alternatePhoneNumber'],
          columnTranslationKeys: [
            'REGISTRATION_PATIENT_SEARCH_HEADER_PHONE_NUMBER',
            'REGISTRATION_PATIENT_SEARCH_HEADER_ALTERNATE_PHONE_NUMBER',
          ],
          type: 'person' as const,
        },
        {
          translationKey: 'REGISTRATION_PATIENT_SEARCH_DROPDOWN_EMAIL',
          fields: ['email'],
          columnTranslationKeys: ['REGISTRATION_PATIENT_SEARCH_HEADER_EMAIL'],
          type: 'person' as const,
        },
        {
          translationKey: 'REGISTRATION_PATIENT_SEARCH_DROPDOWN_VILLAGE',
          fields: ['village'],
          columnTranslationKeys: ['REGISTRATION_PATIENT_SEARCH_HEADER_VILLAGE'],
          type: 'address' as const,
        },
      ],
      appointment: [],
    };

    renderSearchPatient(orderedConfig);

    await waitFor(() => {
      const dropdownButton = screen.getByRole('combobox', {
        name: /PATIENT_SEARCH_ATTRIBUTE_SELECTOR/,
      });
      expect(dropdownButton).toBeInTheDocument();
    });

    await waitFor(() => {
      expect(
        screen.getByText('REGISTRATION_PATIENT_SEARCH_DROPDOWN_PHONE_NUMBER'),
      ).toBeInTheDocument();
    });

    const dropdownButton = screen.getByRole('combobox', {
      name: /PATIENT_SEARCH_ATTRIBUTE_SELECTOR/,
    });
    await userEvent.click(dropdownButton);

    await waitFor(() => {
      const options = screen.getAllByRole('option');
      expect(options[0]).toHaveTextContent(
        'REGISTRATION_PATIENT_SEARCH_DROPDOWN_PHONE_NUMBER',
      );
      expect(options[1]).toHaveTextContent(
        'REGISTRATION_PATIENT_SEARCH_DROPDOWN_EMAIL',
      );
      expect(options[2]).toHaveTextContent(
        'REGISTRATION_PATIENT_SEARCH_DROPDOWN_VILLAGE',
      );
    });
  });

  it.each<[string, SearchPatientConfig]>([
    ['empty', { searchFields: [] }],
    ['omitted', { patientDetailUrl: '/patient/{{patientUuid}}' }],
  ])(
    'should notify that no search config was found when searchFields is %s',
    async (_, config) => {
      renderSearchPatient(config);

      await waitFor(() => {
        expect(mockAddNotification).toHaveBeenCalledWith({
          title: 'CONFIG_ERROR_NOT_FOUND',
          message: 'PATIENT_SEARCH_NO_CONFIG_FOUND',
          type: 'error',
        });
      });
    },
  );

  it('should preserve configured order when appointment and patient attribute fields are mixed', async () => {
    const mixedConfig: SearchPatientConfig = {
      searchFields: [
        {
          translationKey: 'REGISTRATION_PATIENT_SEARCH_DROPDOWN_PHONE_NUMBER',
          fields: ['phoneNumber'],
          columnTranslationKeys: [],
          type: 'person' as const,
        },
        {
          translationKey: 'APPOINTMENT_SEARCH_DROPDOWN_DATE',
          fields: ['appointmentDate'],
          columnTranslationKeys: [],
          type: 'appointment' as const,
          actions: [],
        },
        {
          translationKey: 'REGISTRATION_PATIENT_SEARCH_DROPDOWN_VILLAGE',
          fields: ['village'],
          columnTranslationKeys: [],
          type: 'address' as const,
        },
      ],
    };

    renderSearchPatient(mixedConfig);

    const dropdownButton = await screen.findByRole('combobox', {
      name: /PATIENT_SEARCH_ATTRIBUTE_SELECTOR/,
    });
    await userEvent.click(dropdownButton);

    await waitFor(() => {
      const options = screen.getAllByRole('option');
      expect(options.map((option) => option.textContent)).toEqual([
        'REGISTRATION_PATIENT_SEARCH_DROPDOWN_PHONE_NUMBER',
        'APPOINTMENT_SEARCH_DROPDOWN_DATE',
        'REGISTRATION_PATIENT_SEARCH_DROPDOWN_VILLAGE',
      ]);
    });
  });

  it('should show loading skeleton while config is loading', () => {
    (getConfig as jest.Mock).mockReturnValue(new Promise(() => {}));
    render(
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <SearchPatient extensionParams={mockExtensionParams} />
        </QueryClientProvider>
      </MemoryRouter>,
    );
    expect(
      screen.getByTestId('search-patient-config-loading-test-id'),
    ).toBeInTheDocument();
  });

  it('should show error notification when config fails to load', async () => {
    (getConfig as jest.Mock).mockRejectedValue(
      new Error('Config fetch failed'),
    );
    render(
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <SearchPatient extensionParams={mockExtensionParams} />
        </QueryClientProvider>
      </MemoryRouter>,
    );
    await waitFor(() => {
      expect(
        screen.getByTestId('search-patient-config-error-test-id'),
      ).toBeInTheDocument();
    });
  });

  it('should show error notification when no configUrl is provided', () => {
    render(
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <SearchPatient extensionParams={{ searchHandler: 'defaultSearch' }} />
        </QueryClientProvider>
      </MemoryRouter>,
    );
    expect(
      screen.getByTestId('search-patient-config-error-test-id'),
    ).toBeInTheDocument();
  });

  it('should have no accessibility violations', async () => {
    const { container } = renderSearchPatient();
    await waitFor(() => {
      expect(screen.getByTestId('search-patient-tile')).toBeInTheDocument();
    });
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  describe('appointment date search', () => {
    const DATE_OPTION = 'APPOINTMENT_SEARCH_DROPDOWN_DATE';

    const appointmentConfig: SearchPatientConfig = {
      searchFields: [
        {
          translationKey: DATE_OPTION,
          fields: ['appointmentDate'],
          columnTranslationKeys: ['APPOINTMENT_SEARCH_HEADER_DATE'],
          type: 'appointment' as const,
          actions: [],
        },
      ],
    };

    const selectOption = async (name: string) => {
      await waitFor(() => {
        expect(screen.getByTestId('search-patient-tile')).toBeInTheDocument();
      });
      await userEvent.click(
        screen.getByRole('combobox', {
          name: /PATIENT_SEARCH_ATTRIBUTE_SELECTOR/,
        }),
      );
      await userEvent.click(await screen.findByRole('option', { name }));
    };

    beforeEach(() => {
      (searchAppointmentsByAttribute as jest.Mock).mockResolvedValue([]);
      localStorage.setItem('default_dateFormat', 'MM/dd/yyyy');
    });

    afterEach(() => {
      localStorage.removeItem('default_dateFormat');
    });

    it('shows a date picker pre-filled with today instead of the text input when appointment date is selected', async () => {
      renderSearchPatient(appointmentConfig);
      await selectOption(DATE_OPTION);

      const dateInput = screen.getByTestId('advance-search-date-input');
      expect(dateInput).toBeInTheDocument();
      const localeParts = new Intl.DateTimeFormat().formatToParts(new Date());
      const tokenMap: Record<string, string> = {
        day: 'dd',
        month: 'MM',
        year: 'yyyy',
      };
      const expectedDateFormat = localeParts
        .map((part) => tokenMap[part.type] ?? part.value)
        .join('');
      expect(dateInput).toHaveValue(format(new Date(), expectedDateFormat));
      expect(
        screen.queryByTestId('advance-search-input'),
      ).not.toBeInTheDocument();
      expect(screen.getByTestId('advance-search-button')).toBeEnabled();
    });

    it('searches the selected date when Enter is pressed in the date picker', async () => {
      renderSearchPatient(appointmentConfig);
      await selectOption(DATE_OPTION);

      const today = new Date();
      await userEvent.click(screen.getByTestId('advance-search-date-input'));
      await userEvent.keyboard('{enter}');

      await waitFor(() =>
        expect(searchAppointmentsByAttribute).toHaveBeenCalledTimes(1),
      );
      expect(searchAppointmentsByAttribute).toHaveBeenCalledWith({
        startDate: new Date(
          today.getFullYear(),
          today.getMonth(),
          today.getDate(),
          0,
          0,
          0,
          0,
        ).toISOString(),
        endDate: new Date(
          today.getFullYear(),
          today.getMonth(),
          today.getDate(),
          23,
          59,
          59,
          999,
        ).toISOString(),
      });
    });

    it('searches the selected day as a local start/end of day range', async () => {
      renderSearchPatient(appointmentConfig);
      await selectOption(DATE_OPTION);

      const today = new Date();
      const expectedStart = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate(),
        0,
        0,
        0,
        0,
      ).toISOString();
      const expectedEnd = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate(),
        23,
        59,
        59,
        999,
      ).toISOString();

      await userEvent.click(screen.getByTestId('advance-search-button'));

      await waitFor(() =>
        expect(searchAppointmentsByAttribute).toHaveBeenCalledTimes(1),
      );
      expect(searchAppointmentsByAttribute).toHaveBeenCalledWith({
        startDate: expectedStart,
        endDate: expectedEnd,
      });
    });

    it('shows the searched date in the configured date format in the empty results message', async () => {
      localStorage.setItem('default_dateFormat', 'dd-MMM-yyyy');
      i18n.addResourceBundle(
        'en',
        'translation',
        {
          REGISTRATION_PATIENT_SEARCH_CUSTOM_ATTRIBUTE_EMPTY_MESSAGE:
            'No matching search results for {{searchTerm}}.',
        },
        true,
        true,
      );
      renderSearchPatient(appointmentConfig);
      await selectOption(DATE_OPTION);

      await userEvent.click(screen.getByTestId('advance-search-button'));

      const expectedDate = format(new Date(), 'dd-MMM-yyyy');
      const emptyMessage = await screen.findByText(
        `No matching search results for ${expectedDate}.`,
      );
      expect(emptyMessage).toBeInTheDocument();
    });
  });
});
