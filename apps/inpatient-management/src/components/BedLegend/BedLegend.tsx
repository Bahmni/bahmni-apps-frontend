import {
  Legend,
  sanitizeCssColor,
  type LegendItem,
} from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import { BED_LEGEND_TEST_ID } from '../../constants/bed';
import { DEFAULT_BED_TAG_COLOR } from '../../constants/data';
import type { ColorForTag } from '../../providers/inpatientConfig/models';

interface BedLegendProps {
  colorForTags: ColorForTag[];
  /** The "Current bed" item only makes sense with a bed or patient in context. */
  showCurrent: boolean;
}

/** Explains the bed styles and the configured tag colours (FR-BED-019); the swatches are the design-system `Legend`. */
export const BedLegend = ({ colorForTags, showCurrent }: BedLegendProps) => {
  const { t } = useTranslation();

  const items: LegendItem[] = [
    { id: 'available', label: t('KEY_AVAILABLE'), variant: 'outlined' },
    { id: 'occupied', label: t('KEY_OCCUPIED'), variant: 'filled' },
    {
      id: 'selected',
      label: t('INPATIENT_BED_LEGEND_SELECTED'),
      variant: 'emphasized',
    },
    ...(showCurrent
      ? [
          {
            id: 'current',
            label: t('INPATIENT_BED_LEGEND_CURRENT'),
            variant: 'dashed' as const,
          },
        ]
      : []),
    ...colorForTags.map((entry) => ({
      id: `tag-${entry.name}`,
      label: t(entry.name),
      variant: 'color' as const,
      color: sanitizeCssColor(entry.color) ?? DEFAULT_BED_TAG_COLOR,
    })),
  ];

  return (
    <Legend
      ariaLabel={t('INPATIENT_BED_LEGEND_ARIA')}
      items={items}
      testId={BED_LEGEND_TEST_ID}
    />
  );
};
