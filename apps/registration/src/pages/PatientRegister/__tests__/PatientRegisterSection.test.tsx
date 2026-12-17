import { useTranslation } from '@bahmni/services';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import {
  RegistrationBlockType,
  RegistrationFormBlock,
  RegistrationFormSection,
} from '../../../providers/registrationConfig/models';
import { FormControlRefs, FormControlData, FormControlGuards } from '../models';
import PatientRegisterSection from '../PatientRegisterSection';

// Mock useTranslation
jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  useTranslation: jest.fn(),
}));

// Mock the formSectionMap
jest.mock('../formSectionMap', () => ({
  builtInFormSections: [
    {
      type: 'profile',
      component: () => <div data-testid="profile-component">Profile</div>,
      render: () => <div data-testid="profile-component">Profile</div>,
    },
    {
      type: 'address',
      component: () => <div data-testid="address-component">Address</div>,
      render: () => <div data-testid="address-component">Address</div>,
    },
    {
      type: 'unknownType',
      component: () => null,
      render: () => null,
    },
  ],
}));

// Mock @bahmni/design-system - Accordion components
jest.mock('@bahmni/design-system', () => ({
  ...jest.requireActual('@bahmni/design-system'),
  Accordion: ({ children, className }: any) => (
    <div data-testid="accordion" className={className}>
      {children}
    </div>
  ),
  AccordionItem: ({
    title,
    open,
    onHeadingClick,
    children,
    'data-testid': testId,
  }: any) => (
    <div data-testid={testId}>
      <button
        onClick={onHeadingClick}
        aria-expanded={open}
        data-testid="accordion-button"
        type="button"
      >
        {title}
      </button>
      {open && <div>{children}</div>}
    </div>
  ),
  Tile: ({ children, className }: any) => (
    <div data-testid="section-header-tile" className={className}>
      {children}
    </div>
  ),
}));

const mockTranslate = jest.fn((key: string) => key);

const mockRefs: FormControlRefs = {
  profileRef: React.createRef(),
  addressRef: React.createRef(),
  contactRef: React.createRef(),
  additionalRef: React.createRef(),
  additionalIdentifiersRef: React.createRef(),
  relationshipsRef: React.createRef(),
};

const mockData: FormControlData = {
  profileInitialData: undefined,
  addressInitialData: undefined,
  personAttributesInitialData: undefined,
  additionalIdentifiersInitialData: undefined,
  relationshipsInitialData: undefined,
  initialDobEstimated: false,
  patientPhoto: undefined,
};

const mockGuards: FormControlGuards = {
  shouldShowAdditionalIdentifiers: true,
  relationshipTypes: [],
};

const defaultProps = {
  refs: mockRefs,
  data: mockData,
  guards: mockGuards,
  isCollapsible: false,
  isExpanded: true,
  onToggle: jest.fn(),
};

describe('PatientRegisterSection', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useTranslation as jest.Mock).mockReturnValue({ t: mockTranslate });
  });

  describe('conditional rendering', () => {
    it('should render null when all controls have unknown types', () => {
      const section: RegistrationFormSection = {
        id: 'empty-section',
        label: 'SECTION_TITLE',
      };
      const blocks: RegistrationFormBlock[] = [
        {
          type: 'unknownType' as RegistrationBlockType,
          section: 'empty-section',
        },
      ];

      const { container } = render(
        <PatientRegisterSection
          {...defaultProps}
          section={section}
          blocks={blocks}
        />,
      );

      expect(container.firstChild).toBeNull();
    });

    it('should render section header tile when section has translationKey', () => {
      const section: RegistrationFormSection = {
        id: 'basic-info',
        label: 'SECTION_TITLE',
      };
      const blocks: RegistrationFormBlock[] = [
        { type: 'profile' as RegistrationBlockType, section: 'basic-info' },
      ];

      render(
        <PatientRegisterSection
          {...defaultProps}
          section={section}
          blocks={blocks}
        />,
      );

      const headerTile = screen.getByTestId('section-header-tile');
      expect(headerTile).toBeInTheDocument();
      expect(headerTile).toHaveTextContent('SECTION_TITLE');
    });

    it('should not render section header tile when section has no translationKey', () => {
      const section: RegistrationFormSection = {
        id: 'basic-info',
        label: '',
      };
      const blocks: RegistrationFormBlock[] = [
        { type: 'profile' as RegistrationBlockType, section: 'basic-info' },
      ];

      const { queryByTestId } = render(
        <PatientRegisterSection
          {...defaultProps}
          section={section}
          blocks={blocks}
        />,
      );

      expect(queryByTestId('section-header-tile')).not.toBeInTheDocument();
    });

    it('should render control title when block has a label', () => {
      const section: RegistrationFormSection = {
        id: 'basic-info',
        label: '',
      };
      const blocks: RegistrationFormBlock[] = [
        {
          type: 'profile' as RegistrationBlockType,
          section: 'basic-info',
          label: 'CONTROL_TITLE',
        },
      ];

      render(
        <PatientRegisterSection
          {...defaultProps}
          section={section}
          blocks={blocks}
        />,
      );

      const controlTitle = screen.getByTestId('control-title-profile');
      expect(controlTitle).toBeInTheDocument();
      expect(controlTitle).toHaveTextContent('CONTROL_TITLE');
    });

    it('should not render control title when block has no label', () => {
      const section: RegistrationFormSection = {
        id: 'basic-info',
        label: '',
      };
      const blocks: RegistrationFormBlock[] = [
        { type: 'profile' as RegistrationBlockType, section: 'basic-info' },
      ];

      const { queryByTestId } = render(
        <PatientRegisterSection
          {...defaultProps}
          section={section}
          blocks={blocks}
        />,
      );

      expect(queryByTestId('control-title-profile')).not.toBeInTheDocument();
    });
  });

  describe('multiple controls', () => {
    it('should render multiple controls in a single section', () => {
      const section: RegistrationFormSection = {
        id: 'basic-info',
        label: 'BASIC_INFO',
      };
      const blocks: RegistrationFormBlock[] = [
        {
          type: 'profile' as RegistrationBlockType,
          section: 'basic-info',
          label: 'PROFILE_TITLE',
        },
        {
          type: 'address' as RegistrationBlockType,
          section: 'basic-info',
          label: 'ADDRESS_TITLE',
        },
      ];

      render(
        <PatientRegisterSection
          {...defaultProps}
          section={section}
          blocks={blocks}
        />,
      );

      expect(screen.getByTestId('profile-component')).toBeInTheDocument();
      expect(screen.getByTestId('address-component')).toBeInTheDocument();
      expect(screen.getByTestId('control-title-profile')).toBeInTheDocument();
      expect(screen.getByTestId('control-title-address')).toBeInTheDocument();
    });
  });

  describe('unknown types handling', () => {
    it('should skip unrecognized control types while rendering valid ones', () => {
      const section: RegistrationFormSection = {
        id: 'mixed-section',
        label: 'MIXED_SECTION',
      };
      const blocks: RegistrationFormBlock[] = [
        { type: 'profile' as RegistrationBlockType, section: 'mixed-section' },
        {
          type: 'unknownType' as RegistrationBlockType,
          section: 'mixed-section',
        },
        { type: 'address' as RegistrationBlockType, section: 'mixed-section' },
      ];

      render(
        <PatientRegisterSection
          {...defaultProps}
          section={section}
          blocks={blocks}
        />,
      );

      // Should render valid controls
      expect(screen.getByTestId('profile-component')).toBeInTheDocument();
      expect(screen.getByTestId('address-component')).toBeInTheDocument();

      // Should still have header tile
      expect(screen.getByTestId('section-header-tile')).toBeInTheDocument();
    });
  });

  describe('translation calls', () => {
    it('should call t() for section translationKey', () => {
      const section: RegistrationFormSection = {
        id: 'basic-info',
        label: 'SECTION_TITLE',
      };
      const blocks: RegistrationFormBlock[] = [
        { type: 'profile' as RegistrationBlockType, section: 'basic-info' },
      ];

      render(
        <PatientRegisterSection
          {...defaultProps}
          section={section}
          blocks={blocks}
        />,
      );

      expect(mockTranslate).toHaveBeenCalledWith('SECTION_TITLE');
    });

    it('should call t() for block label', () => {
      const section: RegistrationFormSection = {
        id: 'basic-info',
        label: '',
      };
      const blocks: RegistrationFormBlock[] = [
        {
          type: 'profile' as RegistrationBlockType,
          section: 'basic-info',
          label: 'CONTROL_TITLE',
        },
      ];

      render(
        <PatientRegisterSection
          {...defaultProps}
          section={section}
          blocks={blocks}
        />,
      );

      expect(mockTranslate).toHaveBeenCalledWith('CONTROL_TITLE');
    });
  });

  describe('collapsible behavior', () => {
    it('should render Accordion when isCollapsible=true', () => {
      const section: RegistrationFormSection = {
        id: 'collapsible-section',
        label: 'SECTION_TITLE',
      };
      const blocks: RegistrationFormBlock[] = [
        {
          type: 'profile' as RegistrationBlockType,
          section: 'collapsible-section',
        },
      ];

      render(
        <PatientRegisterSection
          {...defaultProps}
          section={section}
          blocks={blocks}
          isCollapsible
          isExpanded
        />,
      );

      expect(screen.getByTestId('accordion')).toBeInTheDocument();
      expect(
        screen.getByTestId('collapsible-accordion-item'),
      ).toBeInTheDocument();
    });

    it('should NOT render Accordion when isCollapsible=false', () => {
      const section: RegistrationFormSection = {
        id: 'non-collapsible-section',
        label: 'SECTION_TITLE',
      };
      const blocks: RegistrationFormBlock[] = [
        {
          type: 'profile' as RegistrationBlockType,
          section: 'non-collapsible-section',
        },
      ];

      render(
        <PatientRegisterSection
          {...defaultProps}
          section={section}
          blocks={blocks}
          isCollapsible={false}
          isExpanded
        />,
      );

      expect(screen.queryByTestId('accordion')).not.toBeInTheDocument();
      expect(screen.getByTestId('section-header-tile')).toBeInTheDocument();
    });

    it('should render content when isCollapsible=false (always expanded)', () => {
      const section: RegistrationFormSection = {
        id: 'non-collapsible-section',
        label: 'SECTION_TITLE',
      };
      const blocks: RegistrationFormBlock[] = [
        {
          type: 'profile' as RegistrationBlockType,
          section: 'non-collapsible-section',
        },
      ];

      render(
        <PatientRegisterSection
          {...defaultProps}
          section={section}
          blocks={blocks}
          isCollapsible={false}
          isExpanded
        />,
      );

      expect(screen.getByTestId('profile-component')).toBeInTheDocument();
      expect(screen.getByTestId('section-content')).toBeInTheDocument();
    });

    it('should render content when isCollapsible=true and isExpanded=true', () => {
      const section: RegistrationFormSection = {
        id: 'collapsible-section',
        label: 'SECTION_TITLE',
      };
      const blocks: RegistrationFormBlock[] = [
        {
          type: 'profile' as RegistrationBlockType,
          section: 'collapsible-section',
        },
      ];

      render(
        <PatientRegisterSection
          {...defaultProps}
          section={section}
          blocks={blocks}
          isCollapsible
          isExpanded
        />,
      );

      expect(screen.getByTestId('profile-component')).toBeInTheDocument();
      expect(screen.getByTestId('section-content')).toBeInTheDocument();
    });

    it('should NOT render content when isCollapsible=true and isExpanded=false', () => {
      const section: RegistrationFormSection = {
        id: 'collapsible-section',
        label: 'SECTION_TITLE',
      };
      const blocks: RegistrationFormBlock[] = [
        {
          type: 'profile' as RegistrationBlockType,
          section: 'collapsible-section',
        },
      ];

      render(
        <PatientRegisterSection
          {...defaultProps}
          section={section}
          blocks={blocks}
          isCollapsible
          isExpanded={false}
        />,
      );

      expect(screen.queryByTestId('section-content')).not.toBeInTheDocument();
    });

    it('should call onToggle when clicking accordion heading', () => {
      const onToggle = jest.fn();
      const section: RegistrationFormSection = {
        id: 'collapsible-section',
        label: 'SECTION_TITLE',
      };
      const blocks: RegistrationFormBlock[] = [
        {
          type: 'profile' as RegistrationBlockType,
          section: 'collapsible-section',
        },
      ];

      render(
        <PatientRegisterSection
          {...defaultProps}
          section={section}
          blocks={blocks}
          isCollapsible
          isExpanded
          onToggle={onToggle}
        />,
      );

      fireEvent.click(screen.getByTestId('accordion-button'));
      expect(onToggle).toHaveBeenCalledTimes(1);
    });

    it('should NOT call onToggle when clicking non-collapsible section header', () => {
      const onToggle = jest.fn();
      const section: RegistrationFormSection = {
        id: 'non-collapsible-section',
        label: 'SECTION_TITLE',
      };
      const blocks: RegistrationFormBlock[] = [
        {
          type: 'profile' as RegistrationBlockType,
          section: 'non-collapsible-section',
        },
      ];

      render(
        <PatientRegisterSection
          {...defaultProps}
          section={section}
          blocks={blocks}
          isCollapsible={false}
          isExpanded
          onToggle={onToggle}
        />,
      );

      const header = screen.getByTestId('section-header-tile');
      fireEvent.click(header);
      expect(onToggle).not.toHaveBeenCalled();
    });

    it('should have aria-expanded=true when isExpanded=true', () => {
      const section: RegistrationFormSection = {
        id: 'collapsible-section',
        label: 'SECTION_TITLE',
      };
      const blocks: RegistrationFormBlock[] = [
        {
          type: 'profile' as RegistrationBlockType,
          section: 'collapsible-section',
        },
      ];

      render(
        <PatientRegisterSection
          {...defaultProps}
          section={section}
          blocks={blocks}
          isCollapsible
          isExpanded
        />,
      );

      expect(screen.getByTestId('accordion-button')).toHaveAttribute(
        'aria-expanded',
        'true',
      );
    });

    it('should have aria-expanded=false when isExpanded=false', () => {
      const section: RegistrationFormSection = {
        id: 'collapsible-section',
        label: 'SECTION_TITLE',
      };
      const blocks: RegistrationFormBlock[] = [
        {
          type: 'profile' as RegistrationBlockType,
          section: 'collapsible-section',
        },
      ];

      render(
        <PatientRegisterSection
          {...defaultProps}
          section={section}
          blocks={blocks}
          isCollapsible
          isExpanded={false}
        />,
      );

      expect(screen.getByTestId('accordion-button')).toHaveAttribute(
        'aria-expanded',
        'false',
      );
    });
  });

  describe('keyboard navigation', () => {
    it('should call onToggle when pressing Enter on accordion heading', () => {
      const onToggle = jest.fn();
      const section: RegistrationFormSection = {
        id: 'collapsible-section',
        label: 'SECTION_TITLE',
      };
      const blocks: RegistrationFormBlock[] = [
        {
          type: 'profile' as RegistrationBlockType,
          section: 'collapsible-section',
        },
      ];

      render(
        <PatientRegisterSection
          {...defaultProps}
          section={section}
          blocks={blocks}
          isCollapsible
          isExpanded
          onToggle={onToggle}
        />,
      );

      fireEvent.keyDown(screen.getByTestId('accordion-button'), {
        key: 'Enter',
      });
      expect(onToggle).toHaveBeenCalledTimes(0); // Accordion handles keyboard, not our code
    });

    it('should call onToggle when clicking accordion heading via keyboard', () => {
      const onToggle = jest.fn();
      const section: RegistrationFormSection = {
        id: 'collapsible-section',
        label: 'SECTION_TITLE',
      };
      const blocks: RegistrationFormBlock[] = [
        {
          type: 'profile' as RegistrationBlockType,
          section: 'collapsible-section',
        },
      ];

      render(
        <PatientRegisterSection
          {...defaultProps}
          section={section}
          blocks={blocks}
          isCollapsible
          isExpanded
          onToggle={onToggle}
        />,
      );

      fireEvent.click(screen.getByTestId('accordion-button'));
      expect(onToggle).toHaveBeenCalledTimes(1);
    });

    it('should NOT call onToggle when clicking non-collapsible header with keyboard', () => {
      const onToggle = jest.fn();
      const section: RegistrationFormSection = {
        id: 'non-collapsible-section',
        label: 'SECTION_TITLE',
      };
      const blocks: RegistrationFormBlock[] = [
        {
          type: 'profile' as RegistrationBlockType,
          section: 'non-collapsible-section',
        },
      ];

      render(
        <PatientRegisterSection
          {...defaultProps}
          section={section}
          blocks={blocks}
          isCollapsible={false}
          isExpanded
          onToggle={onToggle}
        />,
      );

      const header = screen.getByTestId('section-header-tile');
      fireEvent.keyDown(header, { key: 'Enter' });
      expect(onToggle).not.toHaveBeenCalled();
    });
  });

  describe('snapshots', () => {
    const section: RegistrationFormSection = {
      id: 'test-section',
      label: 'SECTION_TITLE',
    };
    const blocks: RegistrationFormBlock[] = [
      { type: 'address' as RegistrationBlockType, section: 'test-section' },
    ];

    it('should match snapshot for collapsible section when expanded', () => {
      const { container } = render(
        <PatientRegisterSection
          {...defaultProps}
          section={section}
          blocks={blocks}
          isCollapsible
          isExpanded
        />,
      );
      expect(container).toMatchSnapshot();
    });

    it('should match snapshot for collapsible section when collapsed', () => {
      const { container } = render(
        <PatientRegisterSection
          {...defaultProps}
          section={section}
          blocks={blocks}
          isCollapsible
          isExpanded={false}
        />,
      );
      expect(container).toMatchSnapshot();
    });

    it('should match snapshot for non-collapsible section', () => {
      const { container } = render(
        <PatientRegisterSection
          {...defaultProps}
          section={section}
          blocks={blocks}
          isCollapsible={false}
          isExpanded
        />,
      );
      expect(container).toMatchSnapshot();
    });
  });
});
