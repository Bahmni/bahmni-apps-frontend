import { useState } from 'react';
import styles from '../styles/CommonSearchWidget.module.scss';

interface PhotoCellProps {
  src?: string;
}

const PhotoCell = ({ src }: PhotoCellProps) => {
  const [failed, setFailed] = useState(false);

  if (!src || src === '-' || failed) {
    return (
      <span
        className={styles.photoPlaceholder}
        data-testid="photo-placeholder"
        aria-hidden="true"
      />
    );
  }

  return (
    <img
      className={styles.photo}
      src={src}
      alt=""
      loading="lazy"
      data-testid="photo-image"
      onError={() => setFailed(true)}
    />
  );
};

export default PhotoCell;
