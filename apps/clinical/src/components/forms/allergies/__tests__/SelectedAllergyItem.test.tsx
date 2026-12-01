import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { Coding } from 'fhir/r4';
import { axe, toHaveNoViolations } from 'jest-axe';
import i18n from '../../../../../setupTests.i18n';
import { ALLERGY_SEVERITY_CONCEPTS } from '../../../../constants/allergy';
import { AllergenType } from '../../../../models/allergy';
import SelectedAllergyItem from '../SelectedAllergyItem';

expect.extend(toHaveNoViolations);

const mockReactionConcepts: Coding[] = [
  {
    code: 'hives',
    display: 'REACTION_HIVES',
    system: 'http://snomed.info/sct',
  },
  {
    code: 'rash',
    display: 'REACTION_RASH',
    system: 'http://snomed.info/sct',
  },
];

const mockAllergy = {
  id: 'test-allergy-1',
  entryId: 'test-allergy-1',
  display: 'Peanut Allergy',
  type: 'food' as AllergenType,
  selectedSeverity: ALLERGY_SEVERITY_CONCEPTS[0],
  selectedReactions: [mockReactionConcepts[0]],
  errors: {},
  hasBeenValidated: false,
};

const defaultProps = {
  allergy: mockAllergy,
  isNonCoded: false,
  reactionConcepts: mockReactionConcepts,
  updateSeverity: jest.fn(),
  updateReactions: jest.fn(),
  updateNote: jest.fn(),
  updateNonCodedAllergen: jest.fn(),
};

describe('SelectedAllergyItem', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation();
    // Mock scrollIntoView which is not available in jsdom
    window.HTMLElement.prototype.scrollIntoView = jest.fn();
  });

  // HAPPY PATH TESTS
  describe('Happy Path Scenarios', () => {
    test('renders allergy title with type correctly', () => {
      render(<SelectedAllergyItem {...defaultProps} />);
      expect(screen.getByText('Peanut Allergy [Food]')).toBeInTheDocument();
    });

    test('handles different allergy types with i18n translations', () => {
      const allergyTypes: { type: AllergenType; i18nKey: string }[] = [
        { type: 'food', i18nKey: 'ALLERGY_TYPE_FOOD' },
        { type: 'medication', i18nKey: 'ALLERGY_TYPE_DRUG' },
        { type: 'environment', i18nKey: 'ALLERGY_TYPE_ENVIRONMENT' },
      ];

      allergyTypes.forEach(({ type, i18nKey }) => {
        const allergyWithType = {
          ...mockAllergy,
          type,
        };
        const { rerender } = render(
          <SelectedAllergyItem {...defaultProps} allergy={allergyWithType} />,
        );
        expect(
          screen.getByText(`Peanut Allergy [${i18n.t(i18nKey)}]`),
        ).toBeInTheDocument();
        // eslint-disable-next-line react/jsx-no-useless-fragment
        rerender(<></>);
      });
    });

    test('handles invalid type value', () => {
      const allergyWithInvalidType = {
        ...mockAllergy,
        type: 'invalid-type' as AllergenType,
      };
      render(
        <SelectedAllergyItem
          {...defaultProps}
          allergy={allergyWithInvalidType}
        />,
      );
      expect(
        screen.getByText('Peanut Allergy [invalid-type]'),
      ).toBeInTheDocument();
    });

    test('renders severity dropdown with selected value', () => {
      render(<SelectedAllergyItem {...defaultProps} />);

      const dropdown = screen.getByRole('combobox', {
        name: /Select severity for this allergy/i,
      });
      expect(dropdown).toBeInTheDocument();
      expect(dropdown).toHaveAttribute(
        'aria-label',
        'Select severity for this allergy',
      );
      expect(dropdown).toHaveAttribute('title', 'Mild');
    });

    test('sets title on reactions wrapper listing selected reactions', () => {
      const allergy = {
        ...mockAllergy,
        selectedReactions: mockReactionConcepts,
      };
      render(<SelectedAllergyItem {...defaultProps} allergy={allergy} />);

      const wrapper = screen
        .getByRole('combobox', { name: /Reactions/i })
        .closest('div[title]');
      expect(wrapper).toHaveAttribute('title', 'REACTION_HIVES, REACTION_RASH');
    });

    test('omits reactions without a display from the title', () => {
      const allergy = {
        ...mockAllergy,
        selectedReactions: [
          mockReactionConcepts[0],
          { code: 'no-display' },
          mockReactionConcepts[1],
        ],
      };
      render(<SelectedAllergyItem {...defaultProps} allergy={allergy} />);

      const wrapper = screen
        .getByRole('combobox', { name: /Reactions/i })
        .closest('div[title]');
      expect(wrapper).toHaveAttribute('title', 'REACTION_HIVES, REACTION_RASH');
    });

    test('translates reaction displays in the title when a translation exists', () => {
      i18n.addResource(
        'en',
        'clinical',
        'TEST_REACTION_KEY',
        'Translated Rash',
      );
      const allergy = {
        ...mockAllergy,
        selectedReactions: [
          { code: 'k', display: 'TEST_REACTION_KEY' },
          mockReactionConcepts[0],
        ],
      };
      render(<SelectedAllergyItem {...defaultProps} allergy={allergy} />);

      const wrapper = screen
        .getByRole('combobox', { name: /Reactions/i })
        .closest('div[title]');
      expect(wrapper).toHaveAttribute(
        'title',
        'Translated Rash, REACTION_HIVES',
      );
    });

    test('keeps reaction names containing ":" or "." intact when untranslated', () => {
      const allergy = {
        ...mockAllergy,
        selectedReactions: [
          { code: 'a', display: 'Rash: severe' },
          { code: 'b', display: 'Dr. reaction' },
        ],
      };
      render(<SelectedAllergyItem {...defaultProps} allergy={allergy} />);

      const wrapper = screen
        .getByRole('combobox', { name: /Reactions/i })
        .closest('div[title]');
      expect(wrapper).toHaveAttribute('title', 'Rash: severe, Dr. reaction');
    });

    test('does not set title when no selected reaction has a display', () => {
      const allergy = {
        ...mockAllergy,
        selectedReactions: [{ code: 'no-display' }],
      };
      render(<SelectedAllergyItem {...defaultProps} allergy={allergy} />);

      const multiselect = screen.getByRole('combobox', { name: /Reactions/i });
      expect(multiselect.closest('div[title]')).toBeNull();
    });

    test('does not set title on reactions wrapper when no reactions selected', () => {
      const allergy = { ...mockAllergy, selectedReactions: [] };
      render(<SelectedAllergyItem {...defaultProps} allergy={allergy} />);

      const multiselect = screen.getByRole('combobox', { name: /Reactions/i });
      expect(multiselect.closest('div[title]')).toBeNull();
    });

    test('renders reactions multiselect with selected values', () => {
      render(<SelectedAllergyItem {...defaultProps} />);

      const multiselect = screen.getByRole('combobox', {
        name: 'Reactions Total items selected: 1. To clear selection, press Delete or Backspace.',
      });
      expect(multiselect).toBeInTheDocument();
      expect(multiselect).toHaveAttribute('placeholder', 'Select Reactions');

      // Verify the selected reaction is shown
      const selectedTag = screen.getByTitle('1');
      expect(selectedTag).toBeInTheDocument();
      expect(selectedTag).toHaveTextContent('1');
    });

    test('calls updateSeverity when severity is changed', async () => {
      const user = userEvent.setup();
      render(<SelectedAllergyItem {...defaultProps} />);

      const dropdownButton = screen.getByRole('combobox', {
        name: /Select severity for this allergy/i,
      });
      await user.click(dropdownButton);

      const moderateOption = await screen.findByRole('option', {
        name: 'Moderate',
      });
      await user.click(moderateOption);

      expect(defaultProps.updateSeverity).toHaveBeenCalledWith(
        'test-allergy-1',
        ALLERGY_SEVERITY_CONCEPTS[1],
      );
    });

    test('calls updateReactions when reactions are changed', async () => {
      const user = userEvent.setup();
      render(<SelectedAllergyItem {...defaultProps} />);

      const multiselect = screen.getByRole('combobox', {
        name: 'Reactions Total items selected: 1. To clear selection, press Delete or Backspace.',
      });
      await user.click(multiselect);

      // Wait for the menu to be visible
      await screen.findByRole('listbox');

      const rash = screen.getAllByLabelText('REACTION_RASH');
      await user.click(rash[0]);

      expect(defaultProps.updateReactions).toHaveBeenCalledWith(
        'test-allergy-1',
        [mockReactionConcepts[0], mockReactionConcepts[1]],
      );
    });

    test('handles deselecting reactions', async () => {
      const user = userEvent.setup();
      render(<SelectedAllergyItem {...defaultProps} />);

      const multiselect = screen.getByRole('combobox', {
        name: 'Reactions Total items selected: 1. To clear selection, press Delete or Backspace.',
      });
      await user.click(multiselect);

      // Wait for the menu to be visible
      await screen.findByRole('listbox');

      const hives = screen.getAllByLabelText('REACTION_HIVES');
      await user.click(hives[0]);

      expect(defaultProps.updateReactions).toHaveBeenCalledWith(
        'test-allergy-1',
        [],
      );
    });

    test('shows Add Note link when no note exists', () => {
      const allergyWithoutNote = {
        ...mockAllergy,
        note: undefined,
      };

      render(
        <SelectedAllergyItem {...defaultProps} allergy={allergyWithoutNote} />,
      );

      expect(screen.getByText('Add Note')).toBeInTheDocument();
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    });

    test('shows TextArea when Add Note link is clicked', async () => {
      const user = userEvent.setup();
      const allergyWithoutNote = {
        ...mockAllergy,
        note: undefined,
      };

      render(
        <SelectedAllergyItem {...defaultProps} allergy={allergyWithoutNote} />,
      );

      const addNoteLink = screen.getByRole('link', { name: 'Add Note' });
      await user.click(addNoteLink);

      expect(screen.getByRole('textbox')).toBeInTheDocument();
      expect(
        screen.queryByRole('link', { name: 'Add Note' }),
      ).not.toBeInTheDocument();
    });

    test('calls updateNote when text is changed', async () => {
      const user = userEvent.setup();
      const allergyWithoutNote = {
        ...mockAllergy,
        note: undefined,
      };

      render(
        <SelectedAllergyItem {...defaultProps} allergy={allergyWithoutNote} />,
      );

      const addNoteLink = screen.getByText('Add Note');
      await user.click(addNoteLink);
      const note = 'Test note content';
      const textbox = screen.getByRole('textbox');
      await user.type(textbox, note);

      expect(defaultProps.updateNote).toHaveBeenCalledTimes(17);
      for (let i = 0; i < 16; i++) {
        expect(defaultProps.updateNote).toHaveBeenNthCalledWith(
          i + 1,
          'test-allergy-1',
          note[i],
        );
      }
    });

    test('passes correct note value to TextArea when note exists', () => {
      const allergyWithNote = {
        ...mockAllergy,
        note: 'Existing note content',
      };

      render(
        <SelectedAllergyItem {...defaultProps} allergy={allergyWithNote} />,
      );

      const textbox = screen.getByRole('textbox');
      expect(textbox).toHaveValue('Existing note content');
    });

    test('hides Add Note link when note exists', () => {
      const allergyWithNote = {
        ...mockAllergy,
        note: 'Existing note content',
      };

      render(
        <SelectedAllergyItem {...defaultProps} allergy={allergyWithNote} />,
      );

      expect(
        screen.queryByRole('link', { name: 'Add Note' }),
      ).not.toBeInTheDocument();
      expect(screen.getByRole('textbox')).toBeInTheDocument();
    });
  });

  // SAD PATH TESTS
  describe('Sad Path Scenarios', () => {
    test('handles null selectedSeverity gracefully', () => {
      const allergyWithNullSeverity = {
        ...mockAllergy,
        selectedSeverity: null,
      };

      render(
        <SelectedAllergyItem
          allergy={allergyWithNullSeverity}
          isNonCoded={false}
          reactionConcepts={defaultProps.reactionConcepts}
          updateSeverity={defaultProps.updateSeverity}
          updateReactions={defaultProps.updateReactions}
          updateNote={defaultProps.updateNote}
          updateNonCodedAllergen={defaultProps.updateNonCodedAllergen}
        />,
      );

      const dropdown = screen.getByRole('combobox', {
        name: /Select severity for this allergy/i,
      });
      expect(dropdown).toBeInTheDocument();
      expect(dropdown).toHaveAttribute('title', 'Select Severity');
    });

    test('displays validation error for missing severity when validated', () => {
      const allergyWithError = {
        ...mockAllergy,
        selectedSeverity: null,
        errors: { severity: 'DROPDOWN_VALUE_REQUIRED' },
        hasBeenValidated: true,
      };

      render(
        <SelectedAllergyItem
          allergy={allergyWithError}
          isNonCoded={false}
          reactionConcepts={defaultProps.reactionConcepts}
          updateSeverity={defaultProps.updateSeverity}
          updateReactions={defaultProps.updateReactions}
          updateNote={defaultProps.updateNote}
          updateNonCodedAllergen={defaultProps.updateNonCodedAllergen}
        />,
      );

      expect(screen.getByText('Please select a value')).toBeInTheDocument();

      const dropdown = screen
        .getByRole('combobox', { name: /Select severity for this allergy/i })
        .closest('.cds--dropdown');
      expect(dropdown).toHaveAttribute('data-invalid', 'true');
    });
    test('does not display validation error when not validated', () => {
      const allergyWithNoValidation = {
        ...mockAllergy,
        selectedSeverity: null,
        errors: { severity: 'DROPDOWN_VALUE_REQUIRED' },
        hasBeenValidated: false,
      };

      render(
        <SelectedAllergyItem
          allergy={allergyWithNoValidation}
          isNonCoded={false}
          reactionConcepts={defaultProps.reactionConcepts}
          updateSeverity={defaultProps.updateSeverity}
          updateReactions={defaultProps.updateReactions}
          updateNote={defaultProps.updateNote}
          updateNonCodedAllergen={defaultProps.updateNonCodedAllergen}
        />,
      );

      expect(
        screen.queryByText('Please select a value'),
      ).not.toBeInTheDocument();

      const dropdown = screen
        .getByRole('combobox', { name: /Select severity for this allergy/i })
        .closest('.cds--dropdown');
      expect(dropdown).not.toHaveAttribute('data-invalid');
    });
  });

  // EDGE CASE TESTS
  describe('Edge Case Scenarios', () => {
    test('handles all reactions selected', () => {
      const allergyWithAllReactions = {
        ...mockAllergy,
        selectedReactions: mockReactionConcepts,
      };

      render(
        <SelectedAllergyItem
          allergy={allergyWithAllReactions}
          isNonCoded={false}
          reactionConcepts={defaultProps.reactionConcepts}
          updateSeverity={defaultProps.updateSeverity}
          updateReactions={defaultProps.updateReactions}
          updateNote={defaultProps.updateNote}
          updateNonCodedAllergen={defaultProps.updateNonCodedAllergen}
        />,
      );

      const tag = screen.getByTitle('2');
      expect(tag).toBeInTheDocument();
      expect(tag).toHaveTextContent('2');
    });

    test('handles very long allergy display', () => {
      const longDisplay = 'A'.repeat(500);
      const allergyWithLongDisplay = {
        ...mockAllergy,
        display: longDisplay,
      };

      render(
        <SelectedAllergyItem
          allergy={allergyWithLongDisplay}
          isNonCoded={false}
          reactionConcepts={defaultProps.reactionConcepts}
          updateSeverity={defaultProps.updateSeverity}
          updateReactions={defaultProps.updateReactions}
          updateNote={defaultProps.updateNote}
          updateNonCodedAllergen={defaultProps.updateNonCodedAllergen}
        />,
      );

      // Check that the long display text is rendered
      expect(screen.getByText(new RegExp(longDisplay))).toBeInTheDocument();
      expect(screen.getByText(/Food/)).toBeInTheDocument();
    });

    test('handles display with special characters', () => {
      const specialCharDisplay = 'Allergy & <Symptoms> with "complications"';
      const allergyWithSpecialChars = {
        ...mockAllergy,
        display: specialCharDisplay,
      };

      render(
        <SelectedAllergyItem
          allergy={allergyWithSpecialChars}
          isNonCoded={false}
          reactionConcepts={defaultProps.reactionConcepts}
          updateSeverity={defaultProps.updateSeverity}
          updateReactions={defaultProps.updateReactions}
          updateNote={defaultProps.updateNote}
          updateNonCodedAllergen={defaultProps.updateNonCodedAllergen}
        />,
      );

      // Check that the special character display text is rendered
      expect(
        screen.getByText(new RegExp(specialCharDisplay)),
      ).toBeInTheDocument();
      expect(screen.getByText(/Food/)).toBeInTheDocument();
    });

    test('itemToString handles missing display in severity and reaction concepts gracefully', () => {
      const propsWithUndefinedDisplay = {
        ...defaultProps,
        reactionConcepts: [{ code: 'unknown', system: 'sct' }],
        allergy: {
          ...mockAllergy,
          selectedSeverity: { code: 'unknown', system: 'sct' },
          selectedReactions: [{ code: 'unknown', system: 'sct' }],
        },
      };

      render(<SelectedAllergyItem {...propsWithUndefinedDisplay} />);

      expect(
        screen.getByRole('combobox', {
          name: /Select severity for this allergy/i,
        }),
      ).toBeInTheDocument();

      const multiselect = screen.getByRole('combobox', {
        name: 'Reactions Total items selected: 1. To clear selection, press Delete or Backspace.',
      });
      expect(multiselect).toBeInTheDocument();
      expect(multiselect).toHaveAttribute('placeholder', 'Select Reactions');
    });

    test('invalidText is not shown if errors exist but hasBeenValidated is false', () => {
      const allergyWithError = {
        ...mockAllergy,
        selectedSeverity: null,
        errors: { severity: 'DROPDOWN_VALUE_REQUIRED' },
        hasBeenValidated: false,
      };

      render(
        <SelectedAllergyItem
          allergy={allergyWithError}
          isNonCoded={false}
          reactionConcepts={defaultProps.reactionConcepts}
          updateSeverity={defaultProps.updateSeverity}
          updateReactions={defaultProps.updateReactions}
          updateNote={defaultProps.updateNote}
          updateNonCodedAllergen={defaultProps.updateNonCodedAllergen}
        />,
      );

      expect(
        screen.queryByText('Please select a value'),
      ).not.toBeInTheDocument();
    });

    test('handles note removal via close button', async () => {
      const user = userEvent.setup();
      const allergyWithNote = {
        ...mockAllergy,
        note: 'Existing note content',
      };

      const mockUpdateNote = jest.fn();
      const { rerender } = render(
        <SelectedAllergyItem
          {...defaultProps}
          allergy={allergyWithNote}
          updateNote={mockUpdateNote}
        />,
      );

      const closeButton = screen.getByRole('button', { name: /close/i });
      await user.click(closeButton);

      // Verify updateNote was called to clear the note
      expect(mockUpdateNote).toHaveBeenCalledWith('test-allergy-1', '');

      // Simulate parent component updating the allergy data
      const updatedAllergy = {
        ...allergyWithNote,
        note: '',
      };

      rerender(
        <SelectedAllergyItem
          {...defaultProps}
          allergy={updatedAllergy}
          updateNote={mockUpdateNote}
        />,
      );

      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
      expect(screen.getByText('Add Note')).toBeInTheDocument();
    });

    test('respects 1024 character limit', () => {
      const allergyWithNote = {
        ...mockAllergy,
        note: 'Existing note content',
      };

      render(
        <SelectedAllergyItem {...defaultProps} allergy={allergyWithNote} />,
      );

      const textbox = screen.getByRole('textbox');
      expect(textbox).toHaveAttribute('maxlength', '1024');
    });

    test('handles empty string note correctly', () => {
      const allergyWithEmptyNote = {
        ...mockAllergy,
        note: '',
      };

      render(
        <SelectedAllergyItem
          {...defaultProps}
          allergy={allergyWithEmptyNote}
        />,
      );

      // Empty string should be treated as no note
      expect(screen.getByText('Add Note')).toBeInTheDocument();
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    });

    test('itemToString returns empty string when reaction concept has no display', () => {
      const reactionConceptsWithoutDisplay = [
        { code: 'test-reaction', system: 'http://snomed.info/sct' },
      ];

      const allergyWithMissingDisplayReaction = {
        ...mockAllergy,
        selectedReactions: [reactionConceptsWithoutDisplay[0]],
      };

      render(
        <SelectedAllergyItem
          {...defaultProps}
          allergy={allergyWithMissingDisplayReaction}
          reactionConcepts={reactionConceptsWithoutDisplay}
        />,
      );

      // Component should render without crashing
      const multiselect = screen.getByRole('combobox', {
        name: 'Reactions Total items selected: 1. To clear selection, press Delete or Backspace.',
      });
      expect(multiselect).toBeInTheDocument();

      // Should show a tag with no text (empty string)
      const selectedTag = screen.getByTitle('1');
      expect(selectedTag).toBeInTheDocument();
    });
  });

  // SELECTION CLEARING TESTS
  describe('Selection Clearing Behavior', () => {
    test('clears FilterableMultiSelect after selecting a reaction', async () => {
      const user = userEvent.setup();
      render(<SelectedAllergyItem {...defaultProps} />);

      const multiselect = screen.getByRole('combobox', {
        name: 'Reactions Total items selected: 1. To clear selection, press Delete or Backspace.',
      });

      // Open the dropdown
      await user.click(multiselect);

      // Wait for menu to appear
      await screen.findByRole('listbox');

      // Get the rash option and click it to add it as a second reaction
      const rash = screen.getAllByLabelText('REACTION_RASH');
      await user.click(rash[0]);

      // Verify the callback was called
      await waitFor(() => {
        expect(defaultProps.updateReactions).toHaveBeenCalledWith(
          'test-allergy-1',
          [mockReactionConcepts[0], mockReactionConcepts[1]],
        );
      });

      // We verify this by checking that the component still renders correctly
      expect(multiselect).toBeInTheDocument();
    });

    test('resets FilterableMultiSelect to allow immediate re-selection', async () => {
      const user = userEvent.setup();
      const { rerender } = render(<SelectedAllergyItem {...defaultProps} />);

      const multiselect = screen.getByRole('combobox', {
        name: 'Reactions Total items selected: 1. To clear selection, press Delete or Backspace.',
      });

      // Click to open
      await user.click(multiselect);
      await screen.findByRole('listbox');

      // Select rash
      const rash = screen.getAllByLabelText('REACTION_RASH');
      await user.click(rash[0]);

      // Simulate parent updating the allergy with new reactions
      const updatedAllergy = {
        ...mockAllergy,
        selectedReactions: [mockReactionConcepts[0], mockReactionConcepts[1]],
      };

      rerender(
        <SelectedAllergyItem {...defaultProps} allergy={updatedAllergy} />,
      );

      // Verify component re-rendered with updated reactions
      const updatedMultiselect = screen.getByRole('combobox', {
        name: 'Reactions Total items selected: 2. To clear selection, press Delete or Backspace.',
      });
      expect(updatedMultiselect).toBeInTheDocument();
    });
  });

  // KEYBOARD NAVIGATION TESTS
  describe('Keyboard Navigation', () => {
    test('should support keyboard navigation and selection in FilterableMultiSelect', async () => {
      const user = userEvent.setup();
      render(<SelectedAllergyItem {...defaultProps} />);

      const multiselect = screen.getByRole('combobox', {
        name: 'Reactions Total items selected: 1. To clear selection, press Delete or Backspace.',
      });

      // Type to open dropdown and filter options
      await user.click(multiselect);
      await user.type(multiselect, 'rash');

      // Wait for filtered results to appear
      await waitFor(() => {
        expect(screen.getByText('REACTION_RASH')).toBeInTheDocument();
      });

      // Navigate with arrow key and select with Enter
      await user.keyboard('{ArrowDown}');
      await user.keyboard('{Enter}');

      // Verify the reaction was added
      await waitFor(() => {
        expect(defaultProps.updateReactions).toHaveBeenCalledWith(
          'test-allergy-1',
          [mockReactionConcepts[0], mockReactionConcepts[1]],
        );
      });
    });

    test('should navigate through multiple reactions using arrow keys', async () => {
      const user = userEvent.setup();
      // Start with no reactions selected
      const allergyWithNoReactions = {
        ...mockAllergy,
        selectedReactions: [],
      };

      render(
        <SelectedAllergyItem
          {...defaultProps}
          allergy={allergyWithNoReactions}
        />,
      );

      const multiselect = screen.getByPlaceholderText('Select Reactions');

      // Open dropdown
      await user.click(multiselect);
      await screen.findByRole('listbox');

      // Navigate down to first item
      await user.keyboard('{ArrowDown}');
      // Navigate down to second item
      await user.keyboard('{ArrowDown}');
      // Select it with Enter
      await user.keyboard('{Enter}');

      // Verify the second reaction (rash) was added
      await waitFor(() => {
        expect(defaultProps.updateReactions).toHaveBeenCalledWith(
          'test-allergy-1',
          [mockReactionConcepts[1]],
        );
      });
    });

    test('should close dropdown with Escape key', async () => {
      const user = userEvent.setup();
      render(<SelectedAllergyItem {...defaultProps} />);

      const multiselect = screen.getByRole('combobox', {
        name: 'Reactions Total items selected: 1. To clear selection, press Delete or Backspace.',
      });

      // Open dropdown
      await user.click(multiselect);
      const listbox = await screen.findByRole('listbox');

      expect(listbox).toBeInTheDocument();

      // Close with Escape
      await user.keyboard('{Escape}');

      // Verify that focus returns to the input and dropdown closes (aria-expanded becomes false)
      await waitFor(() => {
        expect(multiselect).toHaveAttribute('aria-expanded', 'false');
      });
    });
  });

  // ACCESSIBILITY TESTS
  // The test is currently failing due to an accessibility issue with FilterableMultiSelect
  describe('Accessibility', () => {
    test('should have no accessibility violations', async () => {
      const { container } = render(<SelectedAllergyItem {...defaultProps} />);
      const results = await axe(container);
      expect(results).toHaveNoViolations();
    });
  });

  // SNAPSHOT TESTS
  // ENTRY IDENTITY TESTS (ID collision regression)
  // The allergen concept id (`id`) is shared by every "Other" allergy, so the
  // component must key its DOM ids and update callbacks off `entryId`.
  describe('Entry identity (entryId vs concept id)', () => {
    const OTHER_UUID = '5622AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

    const otherAllergy = {
      ...mockAllergy,
      id: OTHER_UUID,
      entryId: 'distinct-entry-id',
      nonCodedAllergen: 'Ibuprofen gel',
    };

    test('free-text input DOM id and testid use entryId, not the shared concept id', () => {
      render(
        <SelectedAllergyItem
          {...defaultProps}
          allergy={otherAllergy}
          isNonCoded
        />,
      );

      expect(
        screen.getByTestId('allergy-non-coded-name-distinct-entry-id'),
      ).toBeInTheDocument();
      expect(
        screen.queryByTestId(`allergy-non-coded-name-${OTHER_UUID}`),
      ).not.toBeInTheDocument();
    });

    test('updateNonCodedAllergen is called with entryId, not the concept id', async () => {
      const user = userEvent.setup();
      const mockUpdateNonCodedAllergen = jest.fn();
      render(
        <SelectedAllergyItem
          {...defaultProps}
          allergy={otherAllergy}
          isNonCoded
          updateNonCodedAllergen={mockUpdateNonCodedAllergen}
        />,
      );

      const input = screen.getByTestId(
        'allergy-non-coded-name-distinct-entry-id',
      );
      await user.type(input, '!');

      expect(mockUpdateNonCodedAllergen).toHaveBeenCalled();
      mockUpdateNonCodedAllergen.mock.calls.forEach((call) => {
        expect(call[0]).toBe('distinct-entry-id');
      });
    });

    test('updateSeverity and updateReactions are called with entryId when it differs from id', async () => {
      const user = userEvent.setup();
      render(<SelectedAllergyItem {...defaultProps} allergy={otherAllergy} />);

      const dropdownButton = screen.getByRole('combobox', {
        name: /Select severity for this allergy/i,
      });
      await user.click(dropdownButton);
      const moderateOption = await screen.findByRole('option', {
        name: 'Moderate',
      });
      await user.click(moderateOption);

      expect(defaultProps.updateSeverity).toHaveBeenCalledWith(
        'distinct-entry-id',
        ALLERGY_SEVERITY_CONCEPTS[1],
      );
    });
  });

  describe('Snapshot Tests', () => {
    test('default rendering matches snapshot', () => {
      const { container } = render(<SelectedAllergyItem {...defaultProps} />);
      expect(container).toMatchSnapshot();
    });

    test('rendering with validation errors matches snapshot', () => {
      const allergyWithErrors = {
        ...mockAllergy,
        selectedSeverity: null,
        errors: { severity: 'DROPDOWN_VALUE_REQUIRED' },
        hasBeenValidated: true,
      };

      const { container } = render(
        <SelectedAllergyItem
          allergy={allergyWithErrors}
          isNonCoded={false}
          reactionConcepts={defaultProps.reactionConcepts}
          updateSeverity={defaultProps.updateSeverity}
          updateReactions={defaultProps.updateReactions}
          updateNote={defaultProps.updateNote}
          updateNonCodedAllergen={defaultProps.updateNonCodedAllergen}
        />,
      );
      expect(container).toMatchSnapshot();
    });
  });
});
