import { SkeletonPlaceholder, ToggleButtonGroup } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import {
  WARD_SELECTOR_ID,
  WARD_SKELETON_KEYS,
  wardButtonTestId,
} from '../../constants/ward';
import type { AdmissionLocationSummary } from '../../types/ward';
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
    <ToggleButtonGroup
      id={WARD_SELECTOR_ID}
      ariaLabel={t('INPATIENT_WARD_SELECTOR_ARIA')}
      testId="ward-selector-test-id"
      selectedId={selectedWardUuid}
      onSelect={onSelect}
      items={wards.map((ward) => ({
        id: ward.uuid,
        label: ward.name,
        testId: wardButtonTestId(ward.uuid),
      }))}
    />
  );
};

/** Placeholder buttons while the ward list loads (hidden from assistive technology; the region is `aria-busy`). */
export const WardSelectorSkeleton = () => (
  <div className={styles.skeletons} aria-hidden="true">
    {WARD_SKELETON_KEYS.map((key) => (
      <SkeletonPlaceholder
        key={key}
        className={styles.skeleton}
        testId={`ward-skeleton-${key}-test-id`}
      />
    ))}
  </div>
);
