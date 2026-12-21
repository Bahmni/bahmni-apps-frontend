import classNames from 'classnames';
import React, { useRef } from 'react';
import { useCssColorVariable } from '../../hooks/useCssColorVariable';
import { sanitizeCssColor } from '../../utils/cssColors';
import styles from './styles/Legend.module.scss';

/** Look of a swatch: an `outlined` empty box, a `filled` box, an `emphasized` (highlighted) box, a `dashed` box or a box filled with a custom `color`. */
export type LegendSwatchVariant =
  | 'outlined'
  | 'filled'
  | 'emphasized'
  | 'dashed'
  | 'color';

export interface LegendItem {
  /** Unique within the legend. */
  id: string;
  /** Already translated caption: the meaning never rests on the swatch alone. */
  label: string;
  variant: LegendSwatchVariant;
  /** Fill of a `color` swatch; anything `sanitizeCssColor` rejects leaves the swatch without fill. */
  color?: string | null;
}

export interface LegendProps {
  /** Accessible name of the legend (already translated). */
  ariaLabel: string;
  items: LegendItem[];
  testId?: string;
  className?: string;
}

const SWATCH_COLOR_VARIABLE = '--legend-swatch-color';

/** One entry: a decorative swatch and its caption. */
const LegendEntry: React.FC<{ item: LegendItem }> = ({ item }) => {
  const swatchRef = useRef<HTMLSpanElement>(null);
  useCssColorVariable(
    swatchRef,
    SWATCH_COLOR_VARIABLE,
    item.variant === 'color' ? sanitizeCssColor(item.color) : null,
  );
  return (
    <li className={styles.item}>
      <span
        ref={swatchRef}
        className={classNames(styles.swatch, styles[item.variant])}
        aria-hidden="true"
      />
      <span>{item.label}</span>
    </li>
  );
};

/** A list of colour swatches with their captions. All text arrives as props. */
export const Legend: React.FC<LegendProps> = ({
  ariaLabel,
  items,
  testId,
  className,
}) => (
  <ul
    className={classNames(styles.legend, className)}
    aria-label={ariaLabel}
    data-testid={testId}
  >
    {items.map((item) => (
      <LegendEntry key={item.id} item={item} />
    ))}
  </ul>
);

export default Legend;
