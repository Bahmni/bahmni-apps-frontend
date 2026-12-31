import { PatientSearchResultBundle } from '@bahmni/services';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { useNotification } from '../../../../notification';
import { useUserPrivilege } from '../../../../userPrivileges/useUserPrivilege';
import { mockPatient } from '../../__mocks__/mocks';
import PatientSearchResults from '../PatientSearchResults';

jest.mock('../../../../notification');
jest.mock('../../../../userPrivileges/useUserPrivilege');

const phoneSearchFields = [
  {
    translationKey: 'REGISTRATION_PATIENT_SEARCH_DROPDOWN_PHONE_NUMBER',
    fields: ['phoneNumber', 'alternatePhoneNumber'],
    columnTranslationKeys: [],
    expectedFields: [
      {
        field: 'phoneNumber',
        translationKey: 'REGISTRATION_PATIENT_SEARCH_HEADER_PHONE_NUMBER',
      },
    ],
    type: 'person' as const,
  },
];

const buildBundle = (phoneNumbers: string[]): PatientSearchResultBundle => ({
  totalCount: phoneNumbers.length,
  pageOfResults: phoneNumbers.map((phoneNumber, index) => ({
    ...mockPatient,
    uuid: `uuid-${index}`,
    identifier: `ID${index}`,
    customAttribute: JSON.stringify({ phoneNumber }),
  })),
});

const renderResults = (phoneNumbers: string[]) =>
  render(
    <MemoryRouter>
      <PatientSearchResults
        data={buildBundle(phoneNumbers)}
        searchTerm="test"
        isLoading={false}
        isError={false}
        isAdvancedSearch
        isDateSearch={false}
        searchFields={phoneSearchFields}
        selectedFieldType="person"
        setData={jest.fn()}
      />
    </MemoryRouter>,
  );

const getRenderedPhoneNumbers = () =>
  screen
    .getAllByTestId(/^table-cell-ID\d+-phoneNumber$/)
    .map((cell) => cell.textContent);

describe('PatientSearchResults phone number sorting', () => {
  beforeEach(() => {
    (useNotification as jest.Mock).mockReturnValue({
      addNotification: jest.fn(),
    });
    (useUserPrivilege as jest.Mock).mockReturnValue({ userPrivileges: [] });
  });

  it('should sort phone numbers by digit sequence, ignoring leading zeros as numeric value', () => {
    renderResults([
      '+123456',
      '+919876543210',
      '076543',
      '098765',
      '128765',
      '987654',
      '3990907',
      '0123456789',
      '0987654321',
      '5551234567',
      '9876543210',
    ]);

    fireEvent.click(
      screen.getByText('REGISTRATION_PATIENT_SEARCH_HEADER_PHONE_NUMBER'),
    );

    expect(getRenderedPhoneNumbers()).toEqual([
      '0123456789',
      '076543',
      '098765',
      '0987654321',
      '+123456',
      '128765',
      '3990907',
      '5551234567',
      '+919876543210',
      '987654',
      '9876543210',
    ]);
  });

  it('should keep 0123456 and 123456 as distinct, ordered values', () => {
    renderResults(['123456', '0123456']);

    fireEvent.click(
      screen.getByText('REGISTRATION_PATIENT_SEARCH_HEADER_PHONE_NUMBER'),
    );

    expect(getRenderedPhoneNumbers()).toEqual(['0123456', '123456']);
  });

  it('should sort in reverse digit-sequence order when sorted descending', () => {
    renderResults(['0987654321', '123456', '+919876543210', '9876543210']);

    const header = screen.getByText(
      'REGISTRATION_PATIENT_SEARCH_HEADER_PHONE_NUMBER',
    );
    fireEvent.click(header);
    fireEvent.click(header);

    expect(getRenderedPhoneNumbers()).toEqual([
      '9876543210',
      '+919876543210',
      '123456',
      '0987654321',
    ]);
  });

  it('should ignore a leading + and formatting characters so +91 98765 43210 sorts under 9', () => {
    renderResults(['5551234567', '+91 98765 43210', '123456', '0123456']);

    fireEvent.click(
      screen.getByText('REGISTRATION_PATIENT_SEARCH_HEADER_PHONE_NUMBER'),
    );

    expect(getRenderedPhoneNumbers()).toEqual([
      '0123456',
      '123456',
      '5551234567',
      '+91 98765 43210',
    ]);
  });
});
