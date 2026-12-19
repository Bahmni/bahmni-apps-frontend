import { useTranslation } from '@bahmni/services';
import { useRef } from 'react';
import {
  BED_LEGEND_TEST_ID,
  BED_TAG_COLOR_VARIABLE,
} from '../../constants/bed';
import { DEFAULT_BED_TAG_COLOR } from '../../constants/data';
import { sanitizeCssColor } from '../../domain/tagColor';
import { useCssColorVariable } from '../../hooks/useCssColorVariable';
import type { ColorForTag } from '../../providers/inpatientConfig/models';
import styles from './styles/BedLegend.module.scss';

interface LegendItemProps {
  label: string;
  swatchClass: string;
  /** Sanitised tag colour for a tag item; `null` for the built-in items. */
  color?: string | null;
}

/** One legend entry: a decorative swatch and its caption, so meaning never rests on colour alone. */
const LegendItem = ({ label, swatchClass, color = null }: LegendItemProps) => {
  const swatchRef = useRef<HTMLSpanElement>(null);
  useCssColorVariable(swatchRef, BED_TAG_COLOR_VARIABLE, color);
  return (
    <li className={styles.item}>
      <span
        ref={swatchRef}
        className={`${styles.swatch} ${swatchClass}`}
        aria-hidden="true"
      />
      <span>{label}</span>
    </li>
  );
};

interface BedLegendProps {
  colorForTags: ColorForTag[];
  /** The "Current bed" item only makes sense with a bed or patient in context. */
  showCurrent: boolean;
}

/** Explains the bed styles and the configured tag colours (FR-BED-019). */
export const BedLegend = ({ colorForTags, showCurrent }: BedLegendProps) => {
  const { t } = useTranslation();

  return (
    <ul
      className={styles.legend}
      aria-label={t('INPATIENT_BED_LEGEND_ARIA')}
      data-testid={BED_LEGEND_TEST_ID}
    >
      <LegendItem label={t('KEY_AVAILABLE')} swatchClass={styles.available} />
      <LegendItem label={t('KEY_OCCUPIED')} swatchClass={styles.occupied} />
      <LegendItem
        label={t('INPATIENT_BED_LEGEND_SELECTED')}
        swatchClass={styles.selected}
      />
      {showCurrent && (
        <LegendItem
          label={t('INPATIENT_BED_LEGEND_CURRENT')}
          swatchClass={styles.current}
        />
      )}
      {colorForTags.map((entry) => (
        <LegendItem
          key={entry.name}
          label={t(entry.name)}
          swatchClass={styles.tag}
          color={sanitizeCssColor(entry.color) ?? DEFAULT_BED_TAG_COLOR}
        />
      ))}
    </ul>
  );
};
