import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { ContactInfo } from '../ContactInfo';
import type { ContactInfoRef } from '../ContactInfo';

// Mock PersonAttributeInput component
jest.mock('../../../common/PersonAttributeInput', () => ({
  PersonAttributeInput: ({
    uuid,
    name,
    label,
    value,
    onChange,
    error,
  }: {
    uuid: string;
    name: string;
    label: string;
    value: string | number | boolean;
    onChange: (value: string | number | boolean) => void;
    error: string;
  }) => (
    <div data-testid={`person-attribute-input-${name}`}>
      <label htmlFor={uuid}>{label}</label>
      <input
        id={uuid}
        value={value as string}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!error}
        aria-describedby={error ? `${uuid}-error` : undefined}
      />
      {error && <span id={`${uuid}-error`}>{error}</span>}
    </div>
  ),
}));

// Mock the services - only mock useTranslation, use real utility functions
jest.mock('@bahmni/services', () => {
  const actual = jest.requireActual('@bahmni/services');
  return {
    ...actual,
    useTranslation: () => ({
      t: (key: string) => key,
    }),
  };
});

// Mock usePersonAttributeFields hook
const mockUsePersonAttributeFields = jest.fn(() => ({
  attributeFields: [
    {
      uuid: 'phone-uuid',
      name: 'phoneNumber',
      format: 'java.lang.String',
      sortWeight: 1,
    },
    {
      uuid: 'alt-phone-uuid',
      name: 'alternatePhoneNumber',
      format: 'java.lang.String',
      sortWeight: 2,
    },
  ],
  isLoading: false,
  error: null,
}));

jest.mock('../../../../hooks/usePersonAttributeFields', () => ({
  usePersonAttributeFields: () => mockUsePersonAttributeFields(),
}));

// Mock useRegistrationConfig hook
const mockUseRegistrationConfig = jest.fn(() => ({
  registrationConfig: {
    registrationForm: {
      sections: [],
      blocks: [
        {
          type: 'contactInfo',
          section: 'contact',
          label: 'CREATE_PATIENT_SECTION_CONTACT_INFO',
          attributes: [
            {
              name: 'phoneNumber',
              label: 'CREATE_PATIENT_PHONE_NUMBER',
              shown: true,
            },
            {
              name: 'alternatePhoneNumber',
              label: 'CREATE_PATIENT_ALT_PHONE_NUMBER',
              shown: true,
            },
          ],
        },
      ],
    },
    fieldValidation: {
      phoneNumber: {
        pattern: String.raw`^\+?[0-9]{6,15}$`,
        errorMessage: 'Phone number should be 6 to 15 digits',
      },
      alternatePhoneNumber: {
        pattern: String.raw`^\+?[0-9]{6,15}$`,
        errorMessage: 'Alternate phone number should be 6 to 15 digits',
      },
    },
  },
}));

jest.mock('../../../../providers/registrationConfig', () => ({
  useRegistrationConfig: jest.fn(() => mockUseRegistrationConfig()),
}));

describe('ContactInfo', () => {
  let ref: React.RefObject<ContactInfoRef | null>;

  beforeEach(() => {
    ref = React.createRef<ContactInfoRef | null>();
    jest.clearAllMocks();
  });

  describe('Rendering', () => {
    it('should render contact information fields based on config', () => {
      render(<ContactInfo ref={ref} />);

      expect(
        screen.getByLabelText('CREATE_PATIENT_PHONE_NUMBER'),
      ).toBeInTheDocument();
      expect(
        screen.getByLabelText('CREATE_PATIENT_ALT_PHONE_NUMBER'),
      ).toBeInTheDocument();
    });

    it('should not render when no config attributes', () => {
      mockUseRegistrationConfig.mockReturnValue({
        registrationConfig: {
          registrationForm: {
            sections: [],
            blocks: [
              {
                type: 'contactInfo',
                section: 'contact',
                label: 'CREATE_PATIENT_SECTION_CONTACT_INFO',
                attributes: [],
              },
            ],
          },
        },
      } as any);

      const { container } = render(<ContactInfo ref={ref} />);
      expect(container.firstChild).toBeNull();
    });

    it('should only render fields that exist in both API and config', () => {
      mockUseRegistrationConfig.mockReturnValue({
        registrationConfig: {
          registrationForm: {
            sections: [],
            blocks: [
              {
                type: 'contactInfo',
                section: 'contact',
                label: 'CREATE_PATIENT_SECTION_CONTACT_INFO',
                attributes: [
                  {
                    name: 'phoneNumber',
                    label: 'CREATE_PATIENT_PHONE_NUMBER',
                    shown: true,
                  },
                  {
                    name: 'nonExistentField',
                    label: 'SOME_FIELD',
                    shown: true,
                  },
                ],
              },
            ],
          },
        },
      } as any);

      render(<ContactInfo ref={ref} />);

      // Should render phoneNumber (exists in API)
      expect(
        screen.getByLabelText('CREATE_PATIENT_PHONE_NUMBER'),
      ).toBeInTheDocument();

      // Should NOT render nonExistentField (doesn't exist in API)
      expect(screen.queryByLabelText('SOME_FIELD')).not.toBeInTheDocument();
    });

    it('should render fields in the order specified by config attributes', () => {
      mockUsePersonAttributeFields.mockReturnValue({
        attributeFields: [
          {
            uuid: 'phone-uuid',
            name: 'phoneNumber',
            format: 'java.lang.String',
            sortWeight: 1,
          },
          {
            uuid: 'alt-phone-uuid',
            name: 'alternatePhoneNumber',
            format: 'java.lang.String',
            sortWeight: 2,
          },
          {
            uuid: 'email-uuid',
            name: 'email',
            format: 'java.lang.String',
            sortWeight: 3,
          },
        ],
        isLoading: false,
        error: null,
      });

      mockUseRegistrationConfig.mockReturnValue({
        registrationConfig: {
          registrationForm: {
            sections: [],
            blocks: [
              {
                type: 'contactInfo',
                section: 'contact',
                label: 'CREATE_PATIENT_SECTION_CONTACT_INFO',
                attributes: [
                  { name: 'email', label: 'CREATE_PATIENT_EMAIL', shown: true },
                  {
                    name: 'phoneNumber',
                    label: 'CREATE_PATIENT_PHONE_NUMBER',
                    shown: true,
                  },
                  {
                    name: 'alternatePhoneNumber',
                    label: 'CREATE_PATIENT_ALT_PHONE_NUMBER',
                    shown: true,
                  },
                ],
              },
            ],
          },
        },
      } as any);

      render(<ContactInfo ref={ref} />);

      const fields = screen.getAllByTestId(/^person-attribute-input-/);

      expect(fields[0]).toHaveAttribute(
        'data-testid',
        'person-attribute-input-email',
      );
      expect(fields[1]).toHaveAttribute(
        'data-testid',
        'person-attribute-input-phoneNumber',
      );
      expect(fields[2]).toHaveAttribute(
        'data-testid',
        'person-attribute-input-alternatePhoneNumber',
      );
    });
  });

  describe('Input Handling', () => {
    it('should handle input changes', () => {
      render(<ContactInfo ref={ref} />);
      const phoneInput = screen.getByLabelText(
        'CREATE_PATIENT_PHONE_NUMBER',
      ) as HTMLInputElement;

      fireEvent.change(phoneInput, { target: { value: '1234567890' } });
      expect(phoneInput.value).toBe('1234567890');
    });

    it('should update value when input changes', () => {
      render(<ContactInfo ref={ref} />);
      const phoneInput = screen.getByLabelText(
        'CREATE_PATIENT_PHONE_NUMBER',
      ) as HTMLInputElement;

      fireEvent.change(phoneInput, { target: { value: '+911234567890' } });
      expect(phoneInput.value).toBe('+911234567890');
    });

    it('should clear error when valid input is provided', () => {
      render(<ContactInfo ref={ref} />);
      const phoneInput = screen.getByLabelText(
        'CREATE_PATIENT_PHONE_NUMBER',
      ) as HTMLInputElement;

      // First trigger validation to show error
      ref.current?.validate();

      // Then provide valid input
      fireEvent.change(phoneInput, { target: { value: '1234567890' } });

      // Error should be cleared
      const errorElement = screen.queryByText(
        'Phone number should be 6 to 15 digits',
      );
      expect(errorElement).not.toBeInTheDocument();
    });
  });

  describe('Field Validation', () => {
    it('should pass validation for empty optional fields', () => {
      render(<ContactInfo ref={ref} />);

      const isValid = ref.current?.validate();
      expect(isValid).toBe(true);
    });

    it('should fail validation when required field is empty', () => {
      mockUseRegistrationConfig.mockReturnValue({
        registrationConfig: {
          registrationForm: {
            sections: [],
            blocks: [
              {
                type: 'contactInfo',
                section: 'contact',
                label: 'CREATE_PATIENT_SECTION_CONTACT_INFO',
                attributes: [
                  {
                    name: 'phoneNumber',
                    label: 'CREATE_PATIENT_PHONE_NUMBER',
                    required: true,
                    shown: true,
                  },
                ],
              },
            ],
          },
        },
      } as any);

      render(<ContactInfo ref={ref} />);

      const isValid = ref.current?.validate();
      expect(isValid).toBe(false);
    });

    it('should pass validation when required field is filled', () => {
      mockUseRegistrationConfig.mockReturnValue({
        registrationConfig: {
          registrationForm: {
            sections: [],
            blocks: [
              {
                type: 'contactInfo',
                section: 'contact',
                label: 'CREATE_PATIENT_SECTION_CONTACT_INFO',
                attributes: [
                  {
                    name: 'phoneNumber',
                    label: 'CREATE_PATIENT_PHONE_NUMBER',
                    required: true,
                    shown: true,
                  },
                ],
              },
            ],
          },
          fieldValidation: {
            phoneNumber: {
              pattern: String.raw`^\+?[0-9]{6,15}$`,
              errorMessage: 'Phone number should be 6 to 15 digits',
            },
          },
        },
      } as any);

      render(<ContactInfo ref={ref} />);

      const phoneInput = screen.getByLabelText(/CREATE_PATIENT_PHONE_NUMBER/);
      fireEvent.change(phoneInput, { target: { value: '1234567890' } });

      const isValid = ref.current?.validate();
      expect(isValid).toBe(true);
    });
  });
  describe('Required Fields', () => {
    it('should render asterisk for required fields', () => {
      mockUseRegistrationConfig.mockReturnValue({
        registrationConfig: {
          registrationForm: {
            sections: [],
            blocks: [
              {
                type: 'contactInfo',
                section: 'contact',
                label: 'CREATE_PATIENT_SECTION_CONTACT_INFO',
                attributes: [
                  {
                    name: 'phoneNumber',
                    label: 'CREATE_PATIENT_PHONE_NUMBER',
                    required: true,
                    shown: true,
                  },
                  {
                    name: 'alternatePhoneNumber',
                    label: 'CREATE_PATIENT_ALT_PHONE_NUMBER',
                    required: false,
                    shown: true,
                  },
                ],
              },
            ],
          },
        },
      } as any);

      render(<ContactInfo ref={ref} />);

      const phoneLabel = screen.getByTestId(
        'person-attribute-input-phoneNumber',
      );
      expect(phoneLabel.innerHTML).toContain('*');
    });

    it('should not render asterisk for optional fields', () => {
      mockUseRegistrationConfig.mockReturnValue({
        registrationConfig: {
          registrationForm: {
            sections: [],
            blocks: [
              {
                type: 'contactInfo',
                section: 'contact',
                label: 'CREATE_PATIENT_SECTION_CONTACT_INFO',
                attributes: [
                  {
                    name: 'phoneNumber',
                    label: 'CREATE_PATIENT_PHONE_NUMBER',
                    shown: true,
                  },
                ],
              },
            ],
          },
        },
      } as any);

      render(<ContactInfo ref={ref} />);

      const phoneInput = screen.getByTestId(
        'person-attribute-input-phoneNumber',
      );
      expect(phoneInput.innerHTML).not.toContain('*');
    });
  });

  describe('getData Method', () => {
    it('should return only displayed fields when no input provided', () => {
      render(<ContactInfo ref={ref} />);

      const data = ref.current?.getData();

      expect(data).toEqual({});
    });

    it('should return current phone number', () => {
      render(<ContactInfo ref={ref} />);

      const phoneInput = screen.getByLabelText('CREATE_PATIENT_PHONE_NUMBER');
      fireEvent.change(phoneInput, { target: { value: '1234567890' } });

      const data = ref.current?.getData();

      expect(data?.phoneNumber).toBe('1234567890');
    });

    it('should return updated data after changes', () => {
      render(<ContactInfo ref={ref} />);

      const phoneInput = screen.getByLabelText('CREATE_PATIENT_PHONE_NUMBER');

      fireEvent.change(phoneInput, { target: { value: '1111111111' } });
      let data = ref.current?.getData();
      expect(data?.phoneNumber).toBe('1111111111');

      fireEvent.change(phoneInput, { target: { value: '2222222222' } });
      data = ref.current?.getData();
      expect(data?.phoneNumber).toBe('2222222222');
    });
  });

  describe('Dynamic Fields', () => {
    it('should render custom person attributes when configured', () => {
      mockUsePersonAttributeFields.mockReturnValue({
        attributeFields: [
          {
            uuid: 'custom-uuid',
            name: 'customField',
            format: 'java.lang.String',
            sortWeight: 1,
          },
        ],
        isLoading: false,
        error: null,
      });

      mockUseRegistrationConfig.mockReturnValue({
        registrationConfig: {
          registrationForm: {
            sections: [],
            blocks: [
              {
                type: 'contactInfo',
                section: 'contact',
                label: 'CREATE_PATIENT_SECTION_CONTACT_INFO',
                attributes: [
                  {
                    name: 'customField',
                    label: 'CUSTOM_FIELD_LABEL',
                    shown: true,
                  },
                ],
              },
            ],
          },
        },
      } as any);

      render(<ContactInfo ref={ref} />);

      expect(screen.getByLabelText('CUSTOM_FIELD_LABEL')).toBeInTheDocument();
    });
  });
});
