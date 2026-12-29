import { useTranslation } from '@bahmni/services';
import type { QueueTabCount } from '../queueLookup/models';
import styles from './styles/QueueTabLabel.module.scss';

export interface QueueTabLabelProps {
  /** The translated queue label. */
  label: string;
  /** The live count; leave it out for a queue that has none (the "All" search). */
  count?: QueueTabCount;
}

/** Count shown after the label: `(...)` while loading, `(!)` when it failed, `(n)` otherwise (FR-QUEUE-017). */
const QueueCount = ({ state }: { state: QueueTabCount }) => {
  const { t } = useTranslation();
  let text = '(...)';
  let description = t('INPATIENT_QUEUE_COUNT_LOADING_ARIA');
  if (state.kind === 'error') {
    text = '(!)';
    description = t('INPATIENT_QUEUE_COUNT_ERROR_ARIA');
  } else if (state.kind === 'ready') {
    text = `(${state.count})`;
    description = t('INPATIENT_QUEUE_COUNT_ARIA', { count: state.count });
  }

  return (
    <>
      <span
        className={`${styles.count} ${
          state.kind === 'error' ? styles.countError : ''
        }`}
        aria-hidden="true"
      >
        {text}
      </span>
      <span className="cds--visually-hidden">{description}</span>
    </>
  );
};

/** Content of one queue tab: the label and, when given, its count with a text alternative. */
export const QueueTabLabel = ({ label, count }: QueueTabLabelProps) => (
  <>
    <span>{label}</span>
    {count && <QueueCount state={count} />}
  </>
);
