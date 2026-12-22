import { useTranslation } from '@bahmni/services';
import {
  DocumentPrintButton,
  type BedPrintContext,
  type PrintOption,
} from '@bahmni/widgets';
import {
  WARD_LIST_NO_ROWS_KEY,
  WARD_LIST_PRINT_LABEL_KEY,
  WARD_LIST_TEMPLATE_ID,
} from '../../constants/print';
import {
  buildWardListPrintData,
  buildWardListRenderContext,
} from '../../domain/wardListPrint';
import { useInpatientConfig } from '../../providers/inpatientConfig';

export const PRINT_WARD_LIST_TEST_ID = 'print-ward-list-button-test-id';
export const PRINT_NO_ROWS_TEST_ID = 'print-ward-list-no-rows-test-id';

/**
 * The `printAction` node of the list-view toolbar (spec 009 FR-PRINT-001..010): a DocumentPrintButton for the
 * registered `WARD_LIST_V1` template, disabled - with its reason in visually hidden text - when the configured
 * columns leave no printable row.
 */
export const PrintWardListButton = ({
  context,
}: {
  context: BedPrintContext;
}) => {
  const { t } = useTranslation();
  const { inpatientConfig } = useInpatientConfig();
  const attributes = inpatientConfig?.wardListPrintAttributes;
  const { headings, rows } = buildWardListPrintData(context, attributes);
  const hasRows = rows.length > 0;

  const printOptions: PrintOption[] = [
    {
      templateId: WARD_LIST_TEMPLATE_ID,
      translationKey: WARD_LIST_PRINT_LABEL_KEY,
    },
  ];

  return (
    <>
      <DocumentPrintButton
        iconOnly
        data-testid={PRINT_WARD_LIST_TEST_ID}
        disabled={!hasRows}
        printOptions={printOptions}
        renderContext={buildWardListRenderContext(
          context,
          inpatientConfig?.wardListSqlSearchHandler,
          attributes,
        )}
        renderData={{ headings, rows }}
      />
      {!hasRows && (
        <span
          className="cds--visually-hidden"
          data-testid={PRINT_NO_ROWS_TEST_ID}
        >
          {t(WARD_LIST_NO_ROWS_KEY)}
        </span>
      )}
    </>
  );
};
