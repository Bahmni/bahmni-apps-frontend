import { generateUUID, useTranslation } from '@bahmni/services';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe, toHaveNoViolations } from 'jest-axe';
import jsonata from 'jsonata';
import { UserPrivilegeProvider } from '../../../../userPrivileges/UserPrivilegeProvider';
import ResultsTable from '../../components/ResultsTable';
import {
  ResultFieldConfig,
  SortOrder,
  ActionConfig,
  ResultsTableConfig,
} from '../../models';
import {
  mockActions,
  mockActionsWithInvalidExpression,
  mockInvalidExpressionFields,
  mockResultFields,
  mockResultFieldsWithSortOrder,
  mockResultFieldsWithAction,
  mockResultFieldsWithTransform,
  mockResultFieldsWithUnknownTransform,
  mockResultFieldsWithAgeTransform,
  mockResultFieldsWithDateTransform,
  mockResultFieldsWithFilter,
  mockResults,
  mockResultWithoutId,
} from '../__mocks__/resultsTableMocks';

jest.mock('jsonata');

const mockGetCurrentUserPrivileges = jest.fn();
jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  generateUUID: jest.fn(),
  useTranslation: jest.fn(),
  getCurrentUserPrivileges: () => mockGetCurrentUserPrivileges(),
}));
expect.extend(toHaveNoViolations);

const mockJsonata = jsonata as jest.Mock;
const mockGenerateUUID = generateUUID as jest.Mock;
const mockUseTranslation = useTranslation as jest.Mock;

const cursorPagination = {
  currentSet: 0,
  searchId: 'search-1',
  hasNextSet: true,
  hasPreviousSet: false,
  onSetChange: jest.fn(),
};

const renderTable = async (
  overrides: Partial<{
    resultFields: ResultFieldConfig[];
    results: unknown[];
    actions?: ActionConfig[];
    totalCount?: number;
    cursorPagination?: typeof cursorPagination;
    rowSelectMode?: 'single' | 'multi';
    onRowSelect?: (rows: unknown[]) => void;
    withoutProvider?: boolean;
    id?: string;
    testId?: string;
    ariaLabel?: string;
    title?: string;
    emptyStateMessage?: string;
    defaultPageSize?: number;
  }> = {},
) => {
  const { withoutProvider, resultFields, actions, rowSelectMode, ...props } =
    overrides;
  const config: ResultsTableConfig = {
    pageSize: 2,
    batchSize: 6,
    resultFields: resultFields ?? mockResultFields,
    actions,
    rowSelectMode,
  };
  const table = (
    <ResultsTable config={config} results={mockResults} {...props} />
  );
  const result = render(
    withoutProvider ? (
      table
    ) : (
      <UserPrivilegeProvider>{table}</UserPrivilegeProvider>
    ),
  );
  await act(async () => {});
  return result;
};

describe('ResultsTable', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    let count = 0;
    mockGenerateUUID.mockImplementation(() => `uuid-${count++}`);
    mockUseTranslation.mockReturnValue({ t: (key: string) => key });
    mockJsonata.mockReturnValue({
      evaluate: jest.fn().mockResolvedValue('evaluated-value'),
    });
    mockGetCurrentUserPrivileges.mockResolvedValue([]);
  });

  it('shows expression error notification when a field has an invalid expression', async () => {
    mockJsonata.mockImplementationOnce(() => {
      throw new Error('Parse error');
    });
    await renderTable({ resultFields: mockInvalidExpressionFields });
    expect(
      screen.getByTestId('common-search-results-table-error'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('COMMON_SEARCH_INVALID_EXPRESSION'),
    ).toBeInTheDocument();
  });

  it('shows evaluation error when a valid expression throws at runtime', async () => {
    mockJsonata.mockReturnValue({
      evaluate: jest.fn().mockRejectedValue(new Error('Runtime error')),
    });
    await renderTable();
    await waitFor(() => {
      expect(
        screen.getByTestId('common-search-results-table-error'),
      ).toBeInTheDocument();
    });
    expect(
      screen.getByText('COMMON_SEARCH_EVALUATION_ERROR'),
    ).toBeInTheDocument();
  });

  it('shows empty state message when results is an empty array', async () => {
    await renderTable({ results: [] });
    expect(screen.getByText('COMMON_SEARCH_NO_RESULTS')).toBeInTheDocument();
  });

  it('renders the DataTable when results are non-empty', async () => {
    await renderTable();
    await waitFor(() => {
      expect(
        screen.getByTestId('common-search-results-table'),
      ).toBeInTheDocument();
    });
  });

  describe('Accessible name and test id', () => {
    it('uses the given aria label and test id', async () => {
      await renderTable({
        id: 'list-1',
        testId: 'my-table',
        ariaLabel: 'Active Patients',
      });
      const table = screen.getByTestId('my-table');
      expect(table).toBeInTheDocument();
      expect(
        table.querySelector('[aria-label="Active Patients"]'),
      ).not.toBeNull();
    });

    it.each([
      { title: 'My results', expected: 'My results' },
      { title: '', expected: 'COMMON_SEARCH_RESULTS_TABLE_TITLE' },
      { title: undefined, expected: 'COMMON_SEARCH_RESULTS_TABLE_TITLE' },
    ])(
      'names the table "$expected" when there is no aria label and the title is "$title"',
      async ({ title, expected }) => {
        const { container } = await renderTable({ title });
        expect(
          container.querySelector(`[aria-label="${expected}"]`),
        ).not.toBeNull();
      },
    );
  });

  describe('Row ids', () => {
    const rowTestIds = () =>
      screen
        .getAllByTestId(/^table-row-/)
        .map((row) => row.getAttribute('data-testid'));

    it('uses item.id as the row id', async () => {
      await renderTable();
      await waitFor(() => {
        expect(rowTestIds()).toEqual(['table-row-1', 'table-row-2']);
      });
    });

    it('uses item.uuid when the item has no id', async () => {
      await renderTable({ results: [{ uuid: 'u-1' }, { uuid: 'u-2' }] });
      await waitFor(() => {
        expect(rowTestIds()).toEqual(['table-row-u-1', 'table-row-u-2']);
      });
    });

    it('falls back to the row position when the item has neither', async () => {
      await renderTable({
        results: [mockResultWithoutId, mockResultWithoutId],
      });
      await waitFor(() => {
        expect(rowTestIds()).toEqual(['table-row-row-0', 'table-row-row-1']);
      });
      expect(mockGenerateUUID).toHaveBeenCalledTimes(2);
    });

    it('keeps rows apart when an id repeats', async () => {
      await renderTable({ results: [{ id: 'a' }, { id: 'a' }] });
      await waitFor(() => {
        expect(rowTestIds()).toEqual(['table-row-a', 'table-row-a-1']);
      });
    });
  });

  describe('Refreshing the results', () => {
    const fields: ResultFieldConfig[] = [
      { translationKey: 'NAME', expression: 'name' },
    ];
    const table = (results: unknown[], pageResetKey?: string) => (
      <UserPrivilegeProvider>
        <ResultsTable
          config={{ resultFields: fields }}
          results={results}
          defaultPageSize={5}
          pageResetKey={pageResetKey}
        />
      </UserPrivilegeProvider>
    );
    const readsName = () =>
      mockJsonata.mockImplementation((expression: string) => ({
        evaluate: async (item: Record<string, unknown>) => item[expression],
      }));

    it('keeps the same row element when the list refreshes with the same rows', async () => {
      readsName();
      const { rerender } = render(
        table([
          { uuid: 'u-1', name: 'One' },
          { uuid: 'u-2', name: 'Two' },
        ]),
      );
      await act(async () => {});
      const before = screen.getByTestId('table-row-u-1');

      rerender(
        table([
          { uuid: 'u-1', name: 'One' },
          { uuid: 'u-2', name: 'Two' },
        ]),
      );
      await act(async () => {});

      expect(screen.getByTestId('table-row-u-1')).toBe(before);
    });

    it('does not show the empty state before the first rows are ready', async () => {
      render(table(mockResults));
      expect(
        screen.queryByText('COMMON_SEARCH_NO_RESULTS'),
      ).not.toBeInTheDocument();
      await waitFor(() => {
        expect(screen.getAllByTestId(/^table-row-/)).toHaveLength(2);
      });
    });

    it('ignores an earlier evaluation that finishes after a newer one', async () => {
      let release!: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      mockJsonata.mockImplementation((expression: string) => ({
        evaluate: async (item: Record<string, unknown>) => {
          if (item.slow) await gate;
          return item[expression];
        },
      }));
      const { rerender } = render(
        table([{ id: 'old', name: 'Old row', slow: true }]),
      );
      rerender(table([{ id: 'new', name: 'New row' }]));
      await screen.findByText('New row');

      await act(async () => {
        release();
        await gate;
      });

      expect(screen.getByText('New row')).toBeInTheDocument();
      expect(screen.queryByText('Old row')).not.toBeInTheDocument();
    });

    describe('on a paged list', () => {
      const people = Array.from({ length: 12 }, (_, i) => ({
        id: `${i + 1}`,
        name: `Person ${i + 1}`,
      }));
      const copy = () => people.map((person) => ({ ...person }));
      const goToNextPage = async () => {
        await userEvent.click(
          screen.getByRole('button', {
            name: 'COMMON_SEARCH_PAGINATION_NEXT_PAGE',
          }),
        );
      };

      it('keeps the page the user is on while the reset key stays the same', async () => {
        readsName();
        const { rerender } = render(table(people, 'same'));
        await screen.findByText('Person 1');
        await goToNextPage();
        expect(screen.getByText('Person 6')).toBeInTheDocument();

        rerender(table(copy(), 'same'));
        await act(async () => {});

        expect(screen.getByText('Person 6')).toBeInTheDocument();
        expect(screen.queryByText('Person 1')).not.toBeInTheDocument();
      });

      it('goes back to the first page when the reset key changes', async () => {
        readsName();
        const { rerender } = render(table(people, 'first'));
        await screen.findByText('Person 1');
        await goToNextPage();
        expect(screen.getByText('Person 6')).toBeInTheDocument();

        rerender(table(copy(), 'second'));

        expect(await screen.findByText('Person 1')).toBeInTheDocument();
        expect(screen.queryByText('Person 6')).not.toBeInTheDocument();
      });

      it('goes back to the first page on every change when no reset key is given', async () => {
        readsName();
        const { rerender } = render(table(people));
        await screen.findByText('Person 1');
        await goToNextPage();
        expect(screen.getByText('Person 6')).toBeInTheDocument();

        rerender(table(copy()));

        expect(await screen.findByText('Person 1')).toBeInTheDocument();
        expect(screen.queryByText('Person 6')).not.toBeInTheDocument();
      });
    });
  });

  describe('Snapshot', () => {
    it('matches snapshot for empty state', async () => {
      const { container } = await renderTable({ results: [] });
      expect(container).toMatchSnapshot();
    });

    it('matches snapshot for evaluation error state', async () => {
      mockJsonata.mockReturnValue({
        evaluate: jest.fn().mockRejectedValue(new Error('Runtime error')),
      });
      const { container } = await renderTable();
      await waitFor(() => {
        expect(
          screen.getByTestId('common-search-results-table-error'),
        ).toBeInTheDocument();
      });
      expect(container).toMatchSnapshot();
    });

    it('matches snapshot with data', async () => {
      const { container } = await renderTable();
      await waitFor(() => {
        expect(
          screen.getByTestId('common-search-results-table'),
        ).toBeInTheDocument();
      });
      expect(container).toMatchSnapshot();
    });
  });

  describe('Accessibility', () => {
    it('has no a11y violations for empty state', async () => {
      const { container } = await renderTable({ results: [] });
      expect(await axe(container)).toHaveNoViolations();
    });
  });

  describe('Result field transforms', () => {
    it('falls back to the raw value when the transform key is not registered', async () => {
      mockJsonata.mockReturnValue({
        evaluate: jest
          .fn()
          .mockResolvedValue('UNREGISTERED_TRANSFORM_RAW_VALUE'),
      });
      await renderTable({
        resultFields: mockResultFieldsWithUnknownTransform,
        results: [{ id: '1', country: 'UNREGISTERED_TRANSFORM_RAW_VALUE' }],
      });
      await waitFor(() => {
        expect(
          screen.getByText('UNREGISTERED_TRANSFORM_RAW_VALUE'),
        ).toBeInTheDocument();
      });
    });

    it('shows "-" when the evaluated value is null', async () => {
      mockJsonata.mockReturnValue({
        evaluate: jest.fn().mockResolvedValue(null),
      });
      await renderTable({
        resultFields: mockResultFieldsWithTransform,
        results: [{ id: '1', country: null }],
      });
      await waitFor(() => {
        expect(screen.getByText('-')).toBeInTheDocument();
      });
      expect(screen.queryByText('United States')).not.toBeInTheDocument();
    });

    it('shows "-" when the evaluated value is an empty string', async () => {
      mockJsonata.mockReturnValue({
        evaluate: jest.fn().mockResolvedValue(''),
      });
      await renderTable({
        resultFields: mockResultFieldsWithTransform,
        results: [{ id: '1', country: '' }],
      });
      await waitFor(() => {
        expect(screen.getByText('-')).toBeInTheDocument();
      });
    });

    it('sorts formatAge columns by the raw birthDate while displaying the formatted age', async () => {
      mockJsonata.mockImplementation((expression: string) => ({
        evaluate: async (item: Record<string, unknown>) => item[expression],
      }));

      renderTable({
        resultFields: mockResultFieldsWithAgeTransform,
        results: [
          { id: '1', birthDate: '2010-01-01' },
          { id: '2', birthDate: '1980-01-01' },
        ],
      });

      await waitFor(() => {
        expect(screen.getAllByTestId(/^table-row-/)).toHaveLength(2);
      });

      const rows = screen.getAllByTestId(/^table-row-/);
      expect(rows[0]).toHaveTextContent('YEARS');
      expect(rows[1]).toHaveTextContent('YEARS');
      expect(screen.queryByText('1980-01-01')).not.toBeInTheDocument();
      expect(screen.queryByText('2010-01-01')).not.toBeInTheDocument();
      expect(rows[0].textContent).toMatch(/^\d+YEARS/);
      expect(rows[1].textContent).toMatch(/^\d+YEARS/);
      const [olderAge] = rows[0].textContent!.match(/^\d+/)!;
      const [youngerAge] = rows[1].textContent!.match(/^\d+/)!;
      expect(Number(olderAge)).toBeGreaterThan(Number(youngerAge));
    });

    it('sorts formatDate columns by the raw date while displaying the formatted date', async () => {
      mockJsonata.mockImplementation((expression: string) => ({
        evaluate: async (item: Record<string, unknown>) => item[expression],
      }));

      renderTable({
        resultFields: mockResultFieldsWithDateTransform,
        results: [
          { id: '1', registrationDate: '2024-03-28' },
          { id: '2', registrationDate: '2020-01-15' },
        ],
      });

      await waitFor(() => {
        expect(screen.getAllByTestId(/^table-row-/)).toHaveLength(2);
      });

      const rows = screen.getAllByTestId(/^table-row-/);
      expect(rows[0]).toHaveTextContent('2020');
      expect(rows[1]).toHaveTextContent('2024');
      expect(screen.queryByText('2024-03-28')).not.toBeInTheDocument();
      expect(screen.queryByText('2020-01-15')).not.toBeInTheDocument();
    });
  });

  describe('Sort and filter config wiring', () => {
    it('applies sortOrder from config as the initial row order', async () => {
      mockJsonata.mockImplementation((expression: string) => ({
        evaluate: async (item: Record<string, unknown>) => item[expression],
      }));

      await renderTable({
        resultFields: mockResultFieldsWithSortOrder,
        results: [
          { id: '1', name: 'Charlie', age: 30 },
          { id: '2', name: 'Alice', age: 25 },
          { id: '3', name: 'Bob', age: 40 },
        ],
      });

      await waitFor(() => {
        expect(screen.getAllByTestId(/^table-row-/)).toHaveLength(3);
      });

      const rows = screen.getAllByTestId(/^table-row-/);
      expect(rows[0]).toHaveTextContent('Alice');
      expect(rows[1]).toHaveTextContent('Bob');
      expect(rows[2]).toHaveTextContent('Charlie');
    });

    it('uses declaration order as the tiebreak when multiple columns declare sortOrder', async () => {
      mockJsonata.mockImplementation((expression: string) => ({
        evaluate: async (item: Record<string, unknown>) => item[expression],
      }));

      const resultFieldsWithTwoSortColumns: ResultFieldConfig[] = [
        {
          translationKey: 'PATIENT_NAME',
          expression: 'name',
          enableSort: true,
          sortOrder: SortOrder.Ascending,
        },
        {
          translationKey: 'PATIENT_AGE',
          expression: 'age',
          enableSort: true,
          sortOrder: SortOrder.Ascending,
        },
      ];

      await renderTable({
        resultFields: resultFieldsWithTwoSortColumns,
        results: [
          { id: '1', name: 'Bob', age: 40 },
          { id: '2', name: 'Alice', age: 25 },
          { id: '3', name: 'Bob', age: 20 },
        ],
      });

      await waitFor(() => {
        expect(screen.getAllByTestId(/^table-row-/)).toHaveLength(3);
      });

      const rows = screen.getAllByTestId(/^table-row-/);
      expect(rows[0]).toHaveTextContent('Alice');
      expect(rows[1]).toHaveTextContent('Bob');
      expect(rows[1]).toHaveTextContent('20');
      expect(rows[2]).toHaveTextContent('Bob');
      expect(rows[2]).toHaveTextContent('40');
    });

    it('translates every pagination label when the rows are paged in the browser', async () => {
      mockUseTranslation.mockReturnValue({
        t: (key: string, options?: Record<string, unknown>) =>
          options ? `${key}:${JSON.stringify(options)}` : key,
      });
      await renderTable({ defaultPageSize: 1 });

      expect(
        await screen.findByText('COMMON_SEARCH_PAGINATION_ITEMS_PER_PAGE'),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          'COMMON_SEARCH_PAGINATION_ITEM_RANGE:{"min":1,"max":1,"total":2}',
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByText('COMMON_SEARCH_PAGINATION_PAGE_RANGE:{"count":2}'),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', {
          name: 'COMMON_SEARCH_PAGINATION_PREVIOUS_PAGE',
        }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', {
          name: 'COMMON_SEARCH_PAGINATION_NEXT_PAGE',
        }),
      ).toBeInTheDocument();
    });

    it('keeps rows with a blank value last when sorting in either direction', async () => {
      const user = userEvent.setup();
      mockJsonata.mockImplementation((expression: string) => ({
        evaluate: async (item: Record<string, unknown>) => item[expression],
      }));

      await renderTable({
        resultFields: [
          {
            translationKey: 'PATIENT_NAME',
            expression: 'name',
            enableSort: true,
          },
        ],
        results: [
          { id: '1', name: 'Zed' },
          { id: '2', name: '' },
          { id: '3', name: 'Abdi' },
          { id: '4', name: 'Amina' },
        ],
      });
      await waitFor(() => {
        expect(screen.getAllByTestId(/^table-row-/)).toHaveLength(4);
      });
      const rowTexts = () =>
        screen.getAllByTestId(/^table-row-/).map((row) => row.textContent);

      await user.click(screen.getByText('PATIENT_NAME'));
      expect(rowTexts()).toEqual(['Abdi', 'Amina', 'Zed', '-']);

      await user.click(screen.getByText('PATIENT_NAME'));
      expect(rowTexts()).toEqual(['Zed', 'Amina', 'Abdi', '-']);
    });

    it('shows the empty state message when a column filter matches nothing', async () => {
      const user = userEvent.setup();
      const resultFieldsWithFilter: ResultFieldConfig[] = [
        {
          translationKey: 'PATIENT_NAME',
          expression: 'name',
          filterType: 'text',
        },
      ];

      await renderTable({ resultFields: resultFieldsWithFilter });
      await waitFor(() => {
        expect(
          screen.getByTestId('common-search-results-table'),
        ).toBeInTheDocument();
      });

      await user.click(
        screen.getByTestId('common-search-results-table-filter-toggle'),
      );
      const input = screen.getByPlaceholderText('Filter PATIENT_NAME');
      await user.type(input, 'Nonexistent');

      expect(screen.getByText('COMMON_SEARCH_NO_RESULTS')).toBeInTheDocument();
    });
  });

  describe('Navigate action and link rendering', () => {
    it('shows expression error when action navigationURL has invalid JSONata expression', async () => {
      mockJsonata.mockImplementation((expr: string) => {
        if (expr === '$$$invalid') {
          throw new Error('Parse error');
        }
        return { evaluate: jest.fn().mockResolvedValue('evaluated-value') };
      });

      await renderTable({
        resultFields: mockResultFieldsWithAction,
        actions: mockActionsWithInvalidExpression,
      });

      expect(
        screen.getByTestId('common-search-results-table-error'),
      ).toBeInTheDocument();
      expect(
        screen.getByText('COMMON_SEARCH_INVALID_EXPRESSION'),
      ).toBeInTheDocument();
    });

    it('renders cell as link when field has action and href is resolved', async () => {
      mockGetCurrentUserPrivileges.mockResolvedValue([
        { name: 'View Patients', retired: false },
      ]);
      mockJsonata.mockReturnValue({
        evaluate: jest.fn().mockResolvedValue('John Doe'),
      });

      await renderTable({
        resultFields: mockResultFieldsWithAction,
        actions: mockActions,
      });

      await waitFor(() => {
        const link = screen.getByTestId('link-1-uuid-0');
        expect(link).toBeInTheDocument();
        expect(link).toHaveAttribute('href', '/patient/John%20Doe');
      });
    });

    it('renders cell as plain text when action key does not exist in actions array', async () => {
      mockJsonata.mockReturnValue({
        evaluate: jest.fn().mockResolvedValue('evaluated-value'),
      });

      const fieldWithNonExistentAction: ResultFieldConfig[] = [
        {
          translationKey: 'PATIENT_NAME',
          expression: 'name',
          action: 'nonExistentAction',
        },
      ];

      await renderTable({
        resultFields: fieldWithNonExistentAction,
        actions: mockActions,
      });

      await waitFor(() => {
        expect(screen.queryByTestId('link-1-uuid-0')).not.toBeInTheDocument();
      });
    });

    it('renders cell as plain text when href resolution returns null', async () => {
      mockJsonata.mockReturnValue({
        evaluate: jest
          .fn()
          .mockResolvedValueOnce('evaluated-value')
          .mockResolvedValue(null),
      });

      await renderTable({
        resultFields: mockResultFieldsWithAction,
        actions: mockActions,
      });

      await waitFor(() => {
        expect(screen.queryByTestId('link-1-uuid-0')).not.toBeInTheDocument();
      });
    });
  });

  describe('pagination', () => {
    it('should render the set pagination footer when cursor pagination config is provided', async () => {
      await renderTable({ cursorPagination });

      expect(
        screen.getByTestId('common-search-results-table-set-pagination'),
      ).toBeInTheDocument();
    });

    it('should not render a pagination footer when cursor pagination config is not provided', async () => {
      await renderTable();

      expect(
        screen.queryByTestId('common-search-results-table-set-pagination'),
      ).not.toBeInTheDocument();
    });

    const pageLabels = () =>
      screen
        .getAllByTestId(/^common-search-results-table-page-\d+$/)
        .map((button) => button.textContent);

    it('should number pages from 1 on the first set', async () => {
      await renderTable({ cursorPagination });

      expect(pageLabels()).toEqual(['1']);
    });

    it('should continue page numbering across sets', async () => {
      await renderTable({
        cursorPagination: {
          ...cursorPagination,
          currentSet: 1,
          hasPreviousSet: true,
        },
      });

      expect(pageLabels()).toEqual(['4']);
    });

    it('should fetch the next batch when the next-set button is clicked', async () => {
      const onSetChange = jest.fn();
      await renderTable({
        cursorPagination: { ...cursorPagination, onSetChange },
      });

      await userEvent.click(
        screen.getByTestId('common-search-results-table-next-set'),
      );

      expect(onSetChange).toHaveBeenCalledWith('next');
    });

    it('should clear column filters when navigating to another set', async () => {
      await renderTable({
        resultFields: mockResultFieldsWithFilter,
        cursorPagination,
      });

      await userEvent.click(
        screen.getByTestId('common-search-results-table-filter-toggle'),
      );
      const filterInput = screen.getByPlaceholderText('Filter PATIENT_NAME');
      await userEvent.type(filterInput, 'John');
      expect(filterInput).toHaveValue('John');

      await userEvent.click(
        screen.getByTestId('common-search-results-table-next-set'),
      );

      expect(screen.getByPlaceholderText('Filter PATIENT_NAME')).toHaveValue(
        '',
      );
    });

    it('should render the table title without a count when the total count is unknown', async () => {
      await renderTable();

      expect(
        screen.getByText('COMMON_SEARCH_RESULTS_TABLE_TITLE'),
      ).toBeInTheDocument();
    });

    it('should render the table title with the total count when one is provided', async () => {
      await renderTable({ totalCount: 300 });

      expect(
        screen.getByText('COMMON_SEARCH_RESULTS_TABLE_TITLE_WITH_COUNT'),
      ).toBeInTheDocument();
    });
  });

  describe('Row selection', () => {
    it('shows no selection controls when rowSelectMode is not set', async () => {
      await renderTable();
      await waitFor(() => {
        expect(
          screen.getByTestId('common-search-results-table'),
        ).toBeInTheDocument();
      });
      expect(screen.queryAllByRole('radio')).toHaveLength(0);
      expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    });

    it('calls onRowSelect with the selected row during row selection', async () => {
      const onRowSelect = jest.fn();
      await renderTable({ rowSelectMode: 'single', onRowSelect });
      await waitFor(() => {
        expect(screen.getAllByRole('radio')).toHaveLength(mockResults.length);
      });

      await userEvent.click(screen.getAllByRole('radio')[1]);

      expect(onRowSelect).toHaveBeenLastCalledWith([
        expect.objectContaining({ id: '2' }),
      ]);
    });
  });

  describe('Without UserPrivilegeProvider', () => {
    it('renders without a UserPrivilegeProvider', async () => {
      await renderTable({ withoutProvider: true });
      await waitFor(() => {
        expect(
          screen.getByTestId('common-search-results-table'),
        ).toBeInTheDocument();
      });
    });
  });

  describe('Overrides used by list widgets', () => {
    const manyResults = Array.from({ length: 5 }, (_, index) => ({
      id: String(index),
    }));

    it('shows the default title and empty message when no overrides are given', async () => {
      await renderTable({ results: [] });
      expect(
        screen.getByText('COMMON_SEARCH_RESULTS_TABLE_TITLE'),
      ).toBeInTheDocument();
      expect(screen.getByText('COMMON_SEARCH_NO_RESULTS')).toBeInTheDocument();
    });

    it('uses the given empty state message instead of the common search one', async () => {
      await renderTable({ results: [], emptyStateMessage: 'NO_PATIENTS' });
      expect(screen.getByText('NO_PATIENTS')).toBeInTheDocument();
      expect(
        screen.queryByText('COMMON_SEARCH_NO_RESULTS'),
      ).not.toBeInTheDocument();
    });

    it('hides the title when an empty title is given', async () => {
      await renderTable({ title: '' });
      expect(
        screen.queryByText('COMMON_SEARCH_RESULTS_TABLE_TITLE'),
      ).not.toBeInTheDocument();
    });

    it('uses the given id for the table and its test id', async () => {
      await renderTable({ id: 'api-list-results-table' });
      await waitFor(() => {
        expect(
          screen.getByTestId('api-list-results-table'),
        ).toBeInTheDocument();
      });
      expect(
        screen.queryByTestId('common-search-results-table'),
      ).not.toBeInTheDocument();
    });

    it('paginates the rows when a page size is given', async () => {
      await renderTable({ results: manyResults, defaultPageSize: 2 });
      await waitFor(() => {
        expect(
          screen.getByText('COMMON_SEARCH_PAGINATION_ITEMS_PER_PAGE'),
        ).toBeInTheDocument();
      });
    });

    it('shows no pagination when neither a page size nor cursor pagination is given', async () => {
      await renderTable({ results: manyResults });
      await waitFor(() => {
        expect(
          screen.getByTestId('common-search-results-table'),
        ).toBeInTheDocument();
      });
      expect(
        screen.queryByText('COMMON_SEARCH_PAGINATION_ITEMS_PER_PAGE'),
      ).not.toBeInTheDocument();
    });
  });

  describe('Photo field', () => {
    const photoFields: ResultFieldConfig[] = [
      {
        translationKey: 'PATIENT_QUEUE_COLUMN_IMAGE',
        expression: 'photo',
        type: 'image',
      },
    ];
    const photoUrl = '/openmrs/ws/rest/v1/patientImage?patientUuid=abc';

    const renderPhoto = async (value: unknown) => {
      mockJsonata.mockReturnValue({
        evaluate: jest.fn().mockResolvedValue(value),
      });
      await renderTable({
        resultFields: photoFields,
        results: [{ id: '1', photo: value }],
      });
    };

    it('shows the value as an image', async () => {
      await renderPhoto(photoUrl);
      const image = await screen.findByTestId('photo-image');
      expect(image).toHaveAttribute('src', photoUrl);
      expect(image).toHaveAttribute('alt', '');
      expect(image).toHaveAttribute('loading', 'lazy');
    });

    it('shows a placeholder when there is no value', async () => {
      await renderPhoto('');
      expect(
        await screen.findByTestId('photo-placeholder'),
      ).toBeInTheDocument();
      expect(screen.queryByTestId('photo-image')).not.toBeInTheDocument();
    });

    it('falls back to the placeholder when the image cannot be loaded', async () => {
      await renderPhoto(photoUrl);
      fireEvent.error(await screen.findByTestId('photo-image'));
      expect(
        await screen.findByTestId('photo-placeholder'),
      ).toBeInTheDocument();
      expect(screen.queryByTestId('photo-image')).not.toBeInTheDocument();
    });

    it('asks the photo column for the least width it needs', async () => {
      await renderPhoto(photoUrl);
      await screen.findByTestId('photo-image');
      const headers = screen.getAllByRole('columnheader');
      expect(headers).toHaveLength(1);
      expect(headers[0]).toHaveStyle({ width: '1%' });
    });

    it('does not wrap the photo in a link', async () => {
      mockJsonata.mockReturnValue({
        evaluate: jest.fn().mockResolvedValue(photoUrl),
      });
      await renderTable({
        resultFields: [{ ...photoFields[0], action: 'openPatient' }],
        actions: [
          {
            key: 'openPatient',
            type: 'navigate',
            navigationURL: '/clinical/{id}',
          },
        ],
        results: [{ id: '1', photo: photoUrl }],
      });
      expect(await screen.findByTestId('photo-image')).toBeInTheDocument();
      expect(screen.queryByRole('link')).not.toBeInTheDocument();
    });
  });
});
