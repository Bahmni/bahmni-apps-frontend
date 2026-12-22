import {
  clearSearchWidgetRegistry,
  registerSearchWidget,
  type SearchWidgetProps,
} from '@bahmni/widgets';
import { act, render, screen } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import { useEffect } from 'react';
import Search from '..';
import {
  mockExtensionWithIcon,
  mockExtensionWithNoSearchHandler,
  mockExtensionWithRegisteredType,
  mockExtensionWithUnregisteredType,
} from './__mocks__/searchViewMocks';

expect.extend(toHaveNoViolations);

const MockWidget = () => <div data-testid="mock-widget-test-id" />;
MockWidget.displayName = 'MockWidget';

let mockReportedCount: (count: number | null) => void = () => undefined;
const CountingWidget = ({ onCountChange }: SearchWidgetProps) => {
  useEffect(() => {
    mockReportedCount = (count) => onCountChange?.(count);
    onCountChange?.(7);
  }, [onCountChange]);
  return <div data-testid="counting-widget-test-id" />;
};

const LabelWidget = ({ label }: SearchWidgetProps) => (
  <div data-testid="label-widget-test-id">{label}</div>
);

const countingExtension = {
  ...mockExtensionWithRegisteredType,
  id: 'ext-counting',
  extensionParams: { searchHandler: 'countingWidget' },
};

describe('Search', () => {
  beforeEach(() => {
    registerSearchWidget({ key: 'testWidget', component: MockWidget });
    registerSearchWidget({ key: 'countingWidget', component: CountingWidget });
    registerSearchWidget({ key: 'labelWidget', component: LabelWidget });
  });

  afterEach(() => {
    clearSearchWidgetRegistry();
  });

  it('renders nothing when extensions array is empty', () => {
    const { container } = render(<Search extensions={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders a tab per extension', () => {
    render(
      <Search
        extensions={[mockExtensionWithRegisteredType, mockExtensionWithIcon]}
      />,
    );
    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(2);
    expect(tabs[0]).toHaveTextContent('ACTIVE_PATIENTS_SEARCH_LABEL');
    expect(tabs[1]).toHaveTextContent('ALL_PATIENTS_SEARCH_LABEL');
  });

  it('gives the widget the translated tab name as its label', () => {
    render(
      <Search
        extensions={[
          {
            ...mockExtensionWithRegisteredType,
            extensionParams: { searchHandler: 'labelWidget' },
          },
        ]}
      />,
    );
    expect(screen.getByTestId('label-widget-test-id')).toHaveTextContent(
      mockExtensionWithRegisteredType.translationKey!,
    );
  });

  it('renders the registered widget in the tab panel', () => {
    render(<Search extensions={[mockExtensionWithRegisteredType]} />);
    expect(screen.getByTestId('mock-widget-test-id')).toBeInTheDocument();
  });

  it.each([
    {
      description: 'searchHandler key is not registered',
      extension: mockExtensionWithUnregisteredType,
    },
    {
      description: 'extensionParams has no searchHandler',
      extension: mockExtensionWithNoSearchHandler,
    },
  ])('shows not-registered message when $description', ({ extension }) => {
    render(<Search extensions={[extension]} />);
    expect(
      screen.getByTestId('extension-widget-not-registered-test-id'),
    ).toBeInTheDocument();
  });

  it('renders icon when extension has icon', () => {
    render(<Search extensions={[mockExtensionWithIcon]} />);
    expect(
      screen.getByTestId(`${mockExtensionWithIcon.id}-icon-test-id`),
    ).toBeInTheDocument();
  });

  it('does not render icon when extension has no icon', () => {
    render(<Search extensions={[mockExtensionWithRegisteredType]} />);
    expect(
      screen.queryByTestId(
        `${mockExtensionWithRegisteredType.id}-icon-test-id`,
      ),
    ).not.toBeInTheDocument();
  });

  describe('Accessibility', () => {
    it('has no accessibility violations', async () => {
      const { container } = render(
        <Search extensions={[mockExtensionWithRegisteredType]} />,
      );
      expect(await axe(container)).toHaveNoViolations();
    });
  });

  describe('Snapshot', () => {
    it('matches snapshot', () => {
      const { container } = render(
        <Search extensions={[mockExtensionWithRegisteredType]} />,
      );
      expect(container.firstChild).toMatchSnapshot();
    });
  });

  describe('Accessible names', () => {
    it('names each tab by its visible text, including the count', () => {
      render(<Search extensions={[countingExtension]} />);
      expect(
        screen.getByRole('tab', { name: 'ACTIVE_PATIENTS_SEARCH_LABEL (7)' }),
      ).toBeInTheDocument();
    });

    it('names the tab list and the tab panel with readable text', () => {
      render(<Search extensions={[mockExtensionWithRegisteredType]} />);
      expect(
        screen.getByRole('tablist', { name: 'Patient lists' }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('tabpanel', { name: 'ACTIVE_PATIENTS_SEARCH_LABEL' }),
      ).toBeInTheDocument();
    });

    it('gives every not-registered message its own id', () => {
      const { container } = render(
        <Search
          extensions={[
            mockExtensionWithUnregisteredType,
            mockExtensionWithNoSearchHandler,
          ]}
        />,
      );
      const ids = Array.from(container.querySelectorAll('[id]')).map(
        (element) => element.id,
      );
      expect(new Set(ids).size).toBe(ids.length);
    });
  });

  describe('Patient count beside the tab label', () => {
    const tabText = () => screen.getByRole('tab').textContent;

    it('shows the count the widget reports in brackets', () => {
      render(<Search extensions={[countingExtension]} />);
      expect(tabText()).toBe('ACTIVE_PATIENTS_SEARCH_LABEL (7)');
    });

    it('updates the count when the widget reports a new one', () => {
      render(<Search extensions={[countingExtension]} />);
      act(() => mockReportedCount(2));
      expect(tabText()).toBe('ACTIVE_PATIENTS_SEARCH_LABEL (2)');
    });

    it('shows a zero count', () => {
      render(<Search extensions={[countingExtension]} />);
      act(() => mockReportedCount(0));
      expect(tabText()).toBe('ACTIVE_PATIENTS_SEARCH_LABEL (0)');
    });

    it('drops the count when the widget reports it as unknown', () => {
      render(<Search extensions={[countingExtension]} />);
      act(() => mockReportedCount(null));
      expect(tabText()).toBe('ACTIVE_PATIENTS_SEARCH_LABEL');
    });

    it('shows no count for a tab whose widget never reports one', () => {
      render(
        <Search
          extensions={[countingExtension, mockExtensionWithRegisteredType]}
        />,
      );
      expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
        'ACTIVE_PATIENTS_SEARCH_LABEL (7)',
        'ACTIVE_PATIENTS_SEARCH_LABEL',
      ]);
    });
  });
});
