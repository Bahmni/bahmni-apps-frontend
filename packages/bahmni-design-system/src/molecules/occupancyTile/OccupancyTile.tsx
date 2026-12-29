import React, { Fragment } from 'react';
import { ProgressBar } from '../../atoms/progressBar';
import styles from './styles/OccupancyTile.module.scss';

export interface OccupancyTileStat {
  value: number;
  /** Already translated word that follows the number. */
  label: string;
}

export interface OccupancyTileMeter {
  value: number;
  max: number;
  /** Accessible label of the (decorative) meter. */
  label: string;
}

export interface OccupancyTileProps {
  title: string;
  /** Secondary line under the title, for example the size. */
  subtitle?: string;
  /** Numbers with their words, shown on one line separated by a dot. */
  stats: OccupancyTileStat[];
  /** Occupancy meter; hidden from assistive technology, the stats are the accessible source. Omit for none. */
  meter?: OccupancyTileMeter;
}

/** Content of a selectable occupancy tile: title, subtitle, counted stats and an optional meter. */
export const OccupancyTile: React.FC<OccupancyTileProps> = ({
  title,
  subtitle,
  stats,
  meter,
}) => (
  <span className={styles.content}>
    <span className={styles.title}>{title}</span>
    {subtitle && <span>{subtitle}</span>}
    <span>
      {stats.map((stat, index) => (
        <Fragment key={stat.label}>
          {index > 0 && ' · '}
          <span>{stat.value}</span> <span>{stat.label}</span>
        </Fragment>
      ))}
    </span>
    {meter && (
      <span aria-hidden="true" className={styles.meter}>
        <ProgressBar
          label={meter.label}
          hideLabel
          size="small"
          value={meter.value}
          max={meter.max}
        />
      </span>
    )}
  </span>
);

export default OccupancyTile;
