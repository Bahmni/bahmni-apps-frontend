import type { BedPrintContext } from '@bahmni/widgets';
import { render, screen } from '@testing-library/react';
import { useInpatientConfig } from '../../../providers/inpatientConfig';
import { INPATIENT_CONFIG_DEFAULTS } from '../../../providers/inpatientConfig/constants';
import {
  PrintWardListButton,
  PRINT_NO_ROWS_TEST_ID,
} from '../PrintWardListButton';

jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  useActivePractitioner: () => ({ practitioner: { uuid: 'pr-1' } }),
  // The print mechanism is the widget's own concern (it has its own tests); here it records the props it receives.
  DocumentPrintButton: ({
    printOptions,
    renderContext,
    renderData,
    disabled,
    iconOnly,
  }: {
    printOptions?: Array<{ templateId: string; translationKey: string }>;
    renderContext: Record<string, string>;
    renderData?: Record<string, unknown>;
    disabled?: boolean;
    iconOnly?: boolean;
  }) => (
    <button
      data-testid="document-print-button-test-id"
      data-template={printOptions?.[0]?.templateId}
      data-translation={printOptions?.[0]?.translationKey}
      data-context={JSON.stringify(renderContext)}
      data-data={JSON.stringify(renderData)}
      data-icon-only={String(iconOnly)}
      data-disabled={String(disabled)}
    >
      Print list
    </button>
  ),
}));
jest.mock('../../../providers/inpatientConfig', () => ({
  ...jest.requireActual('../../../providers/inpatientConfig'),
  useInpatientConfig: jest.fn(),
}));

const mockConfig = useInpatientConfig as jest.Mock;

const rows: BedPrintContext['rows'] = [
  { 'Bed Number': 'G1', 'Patient Name': 'Alice', Age: 30 },
  { 'Bed Number': '', 'Patient Name': '', Age: null },
];

const context = (printRows: BedPrintContext['rows'] = rows): BedPrintContext =>
  ({
    room: {
      name: 'Room-1',
      totalBeds: 5,
      availableBeds: 3,
      occupiedBeds: 2,
      beds: [],
    },
    wardName: 'General Ward',
    headings: ['Bed Number', 'Patient Name', 'Age'],
    rows: printRows,
  }) as BedPrintContext;

beforeEach(() => {
  mockConfig.mockReturnValue({
    inpatientConfig: {
      ...INPATIENT_CONFIG_DEFAULTS,
      wardListPrintEnabled: true,
      wardListSqlSearchHandler: 'Bahmni.Bed.List',
      wardListPrintAttributes: ['Bed Number', 'Patient Name'],
    },
  });
});

describe('PrintWardListButton', () => {
  it('BM-PRINT-17, DEF-PRINT-07: the node hands the widget the WARD_LIST_V1 option, the label key, the render context and the printable data', () => {
    render(<PrintWardListButton context={context()} />);

    const button = screen.getByTestId('document-print-button-test-id');
    expect(button).toHaveAttribute('data-template', 'WARD_LIST_V1');
    expect(button).toHaveAttribute(
      'data-translation',
      'INPATIENT_BED_PRINT_ARIA',
    );
    expect(button).toHaveAttribute('data-icon-only', 'true');
    expect(
      JSON.parse(button.getAttribute('data-data') ?? '{}').rows,
    ).toHaveLength(1);
    expect(button.getAttribute('data-disabled')).toBe('false');
    expect(screen.queryByTestId(PRINT_NO_ROWS_TEST_ID)).toBeNull();
  });

  it('DEF-PRINT-05, BM-PRINT-05, BM-PRINT-06: with no printable row the control is disabled and its reason is the hidden text', () => {
    render(
      <PrintWardListButton
        context={context([{ 'Bed Number': '', 'Patient Name': '' }])}
      />,
    );

    expect(screen.getByTestId('document-print-button-test-id')).toHaveAttribute(
      'data-disabled',
      'true',
    );
    expect(screen.getByTestId(PRINT_NO_ROWS_TEST_ID)).toHaveTextContent(
      'There are no patients to print.',
    );
  });
});
