import classNames from 'classnames';
import type { ReactNode } from 'react';
import styles from './styles/BedDetailsPanel.module.scss';

interface BedDetailRowProps {
  label: string;
  children?: ReactNode;
  /** Row-specific layout (the Tags row keeps its label and the chips on one line). */
  className?: string;
}

/** One label/value pair of the details panel (`dl > div > dt + dd`); the value may be empty. */
export const BedDetailRow = ({
  label,
  children,
  className,
}: BedDetailRowProps) => (
  <div className={classNames(styles.row, className)}>
    <dt className={styles.label}>{label}</dt>
    <dd className={styles.value}>{children}</dd>
  </div>
);
