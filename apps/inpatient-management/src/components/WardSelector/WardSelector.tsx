import { Button, SkeletonPlaceholder } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import {
  WARD_SELECTOR_ID,
  WARD_SKELETON_KEYS,
  wardButtonTestId,
} from '../../constants/ward';
import type { AdmissionLocationSummary } from '../../services/ward';
import styles from './styles/WardSelector.module.scss';

interface WardSelectorProps {
  wards: AdmissionLocationSummary[];
  selectedWardUuid: string | null;
  onSelect: (uuid: string) => void;
}

/** One toggle button per ward, in the order given (the ward list is already sorted by name). */
export const WardSelector = ({
  wards,
  selectedWardUuid,
  onSelect,
}: WardSelectorProps) => {
  const { t } = useTranslation();

  return (
    <div
      id={WARD_SELECTOR_ID}
      role="group"
      aria-label={t('INPATIENT_WARD_SELECTOR_ARIA')}
      className={styles.wards}
      data-testid="ward-selector-test-id"
    >
      {wards.map((ward) => {
        const isSelected = ward.uuid === selectedWardUuid;
        return (
          <Button
            key={ward.uuid}
            kind={isSelected ? 'primary' : 'tertiary'}
            aria-pressed={isSelected}
            className={styles.ward}
            testId={wardButtonTestId(ward.uuid)}
            onClick={() => onSelect(ward.uuid)}
          >
            {ward.name}
          </Button>
        );
      })}
    </div>
  );
};

/** Placeholder buttons while the ward list loads (hidden from assistive technology; the region is `aria-busy`). */
export const WardSelectorSkeleton = () => (
  <div className={styles.wards} aria-hidden="true">
    {WARD_SKELETON_KEYS.map((key) => (
      <SkeletonPlaceholder
        key={key}
        className={styles.skeleton}
        testId={`ward-skeleton-${key}-test-id`}
      />
    ))}
  </div>
);
