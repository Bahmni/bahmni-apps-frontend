import classNames from 'classnames';
import React from 'react';
import { Tile } from '../../atoms/tile';
import styles from './styles/StatSummary.module.scss';

export interface StatSummaryItem {
  value: number;
  /** Already translated word next to the number. */
  label: string;
}

export interface StatSummaryProps {
  /** Accessible name of the summary (already translated). */
  ariaLabel: string;
  /** The main figure, shown first and larger: word, then number. */
  headline: StatSummaryItem;
  /** The other figures: number, then word. */
  stats: StatSummaryItem[];
  testId?: string;
  className?: string;
}

/** Non-interactive summary of figures: numbers and words are separate texts. */
export const StatSummary: React.FC<StatSummaryProps> = ({
  ariaLabel,
  headline,
  stats,
  testId,
  className,
}) => (
  <Tile className={classNames(styles.summary, className)}>
    <fieldset
      className={styles.group}
      aria-label={ariaLabel}
      data-testid={testId}
    >
      <p className={styles.headline}>
        <span>{headline.label}</span>{' '}
        <span className={styles.count}>{headline.value}</span>
      </p>
      {stats.map((stat) => (
        <p key={stat.label} className={styles.line}>
          <span className={styles.count}>{stat.value}</span>{' '}
          <span>{stat.label}</span>
        </p>
      ))}
    </fieldset>
  </Tile>
);

export default StatSummary;
