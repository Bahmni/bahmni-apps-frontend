import { useTranslation } from '@bahmni/services';
import { useUserPrivilege } from '@bahmni/widgets';
import { useMemo } from 'react';
import {
  QueueConfigState,
  type QueueConfigStateKind,
} from '../components/QueueConfigState';
import { QueueTabs } from '../components/QueueTabs';
import { QUEUE_PAGE_ID, QUEUE_PAGE_TEST_ID } from '../constants/queue';
import { getVisibleQueues } from '../domain/queueDefinitions';
import { useQueueConfig } from '../hooks/useQueueConfig';
import styles from './styles/QueuesPage.module.scss';

/** Patient Queues tab: one tab per permitted queue of `ipd/extension.json`, each with a live count (spec 005). */
export const QueuesPage = () => {
  const { t } = useTranslation();
  const { userPrivileges } = useUserPrivilege();
  const { data: definitions, isPending, isError, refetch } = useQueueConfig();
  const visible = useMemo(
    () => getVisibleQueues(definitions ?? [], userPrivileges),
    [definitions, userPrivileges],
  );

  let state: QueueConfigStateKind | undefined;
  if (isPending) state = 'loading';
  else if (isError) state = 'error';
  else if (visible.length === 0) state = 'none';

  return (
    <section
      id={QUEUE_PAGE_ID}
      data-testid={QUEUE_PAGE_TEST_ID}
      className={styles.card}
    >
      <div className={styles.band}>
        <h2 className={styles.title}>{t('INPATIENT_QUEUE_PAGE_TITLE')}</h2>
      </div>
      {state ? (
        <QueueConfigState kind={state} onRetry={() => void refetch()} />
      ) : (
        <QueueTabs visible={visible} />
      )}
    </section>
  );
};
