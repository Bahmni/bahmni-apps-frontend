import { act, render, screen } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import { useEffect } from 'react';
import type { SearchWidgetProps } from '../../models';
import {
  clearSearchWidgetRegistry,
  registerSearchWidget,
} from '../../registry';
import SearchExtensionTabs from '../SearchExtensionTabs';
import {
  mockExtensionWithIcon,
  mockExtensionWithNoSearchHandler,
  mockExtensionWithRegisteredType,
  mockExtensionWithUnregisteredType,
} from './__mocks__/queueMocks';

expect.extend(toHaveNoViolations);

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  useTranslation: () => ({ t: (key: string) => key }),
}));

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

describe('SearchExtensionTabs', () => {
  beforeEach(() => {
    registerSearchWidget({ key: 'testWidget', component: MockWidget });
    registerSearchWidget({ key: 'countingWidget', component: CountingWidget });
    registerSearchWidget({ key: 'labelWidget', component: LabelWidget });
  });

  afterEach(() => {
    clearSearchWidgetRegistry();
  });

  it('renders nothing when extensions array is empty', () => {
    const { container } = render(<SearchExtensionTabs extensions={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders a tab per extension', () => {
    render(
      <SearchExtensionTabs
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
      <SearchExtensionTabs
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
    render(
      <SearchExtensionTabs extensions={[mockExtensionWithRegisteredType]} />,
    );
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
    render(<SearchExtensionTabs extensions={[extension]} />);
    expect(
      screen.getByTestId('extension-widget-not-registered-test-id'),
    ).toBeInTheDocument();
  });

  it('renders icon when extension has icon', () => {
    render(<SearchExtensionTabs extensions={[mockExtensionWithIcon]} />);
    expect(
      screen.getByTestId(`${mockExtensionWithIcon.id}-icon-test-id`),
    ).toBeInTheDocument();
  });

  it('does not render icon when extension has no icon', () => {
    render(
      <SearchExtensionTabs extensions={[mockExtensionWithRegisteredType]} />,
    );
    expect(
      screen.queryByTestId(
        `${mockExtensionWithRegisteredType.id}-icon-test-id`,
      ),
    ).not.toBeInTheDocument();
  });

  describe('Accessibility', () => {
    it('has no accessibility violations', async () => {
      const { container } = render(
        <SearchExtensionTabs extensions={[mockExtensionWithRegisteredType]} />,
      );
      expect(await axe(container)).toHaveNoViolations();
    });
  });

  describe('Snapshot', () => {
    it('matches snapshot', () => {
      const { container } = render(
        <SearchExtensionTabs extensions={[mockExtensionWithRegisteredType]} />,
      );
      expect(container.firstChild).toMatchSnapshot();
    });
  });

  describe('Accessible names', () => {
    it('names each tab by its visible text, including the count', () => {
      render(<SearchExtensionTabs extensions={[countingExtension]} />);
      expect(
        screen.getByRole('tab', { name: 'ACTIVE_PATIENTS_SEARCH_LABEL (7)' }),
      ).toBeInTheDocument();
    });

    it('names the tab list and the tab panel with readable text', () => {
      render(
        <SearchExtensionTabs
          extensions={[mockExtensionWithRegisteredType]}
          tabListLabel="Patient lists"
        />,
      );
      expect(
        screen.getByRole('tablist', { name: 'Patient lists' }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('tabpanel', { name: 'ACTIVE_PATIENTS_SEARCH_LABEL' }),
      ).toBeInTheDocument();
    });

    it('gives every not-registered message its own id', () => {
      const { container } = render(
        <SearchExtensionTabs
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
      render(<SearchExtensionTabs extensions={[countingExtension]} />);
      expect(tabText()).toBe('ACTIVE_PATIENTS_SEARCH_LABEL (7)');
    });

    it('updates the count when the widget reports a new one', () => {
      render(<SearchExtensionTabs extensions={[countingExtension]} />);
      act(() => mockReportedCount(2));
      expect(tabText()).toBe('ACTIVE_PATIENTS_SEARCH_LABEL (2)');
    });

    it('shows a zero count', () => {
      render(<SearchExtensionTabs extensions={[countingExtension]} />);
      act(() => mockReportedCount(0));
      expect(tabText()).toBe('ACTIVE_PATIENTS_SEARCH_LABEL (0)');
    });

    it('drops the count when the widget reports it as unknown', () => {
      render(<SearchExtensionTabs extensions={[countingExtension]} />);
      act(() => mockReportedCount(null));
      expect(tabText()).toBe('ACTIVE_PATIENTS_SEARCH_LABEL');
    });

    it('shows no count for a tab whose widget never reports one', () => {
      render(
        <SearchExtensionTabs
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
