import type { ReactNode } from 'react';
import styles from './styles/BedDetailsPanel.module.scss';

interface BedDetailRowProps {
  label: string;
  children?: ReactNode;
}

/** One label/value pair of the details panel (`dl > div > dt + dd`); the value may be empty. */
export const BedDetailRow = ({ label, children }: BedDetailRowProps) => (
  <div className={styles.row}>
    <dt className={styles.label}>{label}</dt>
    <dd className={styles.value}>{children}</dd>
  </div>
);
