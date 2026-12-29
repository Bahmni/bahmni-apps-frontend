import { InlineNotification } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import { BED_TAG_TEST_IDS } from '../../constants/bedTags';
import type { TagUpdateSummary } from '../../types/bedTag';
import styles from './styles/BedTagsDialog.module.scss';

/**
 * What an Update could not do (FR-TAG-012): each failed tag by name, the permission message on a 403 and, when some
 * changes were saved, that fact. The dialog and the draft stay as they were so Update can retry what is outstanding.
 */
export const BedTagsFailures = ({ summary }: { summary: TagUpdateSummary }) => {
  const { t } = useTranslation();

  return (
    <InlineNotification
      className={styles.failures}
      testId={BED_TAG_TEST_IDS.failures}
      kind="error"
      role="alert"
      lowContrast
      hideCloseButton
      title={t('INPATIENT_TAG_UPDATE_FAILED_TITLE')}
    >
      {(summary.failures.length > 0 || summary.hasPermissionDenied) && (
        <ul className={styles.failureList}>
          {summary.failures.map(({ operation, messageKey, name }) => (
            <li
              key={`${operation.kind}-${
                operation.kind === 'add'
                  ? operation.tag.uuid
                  : operation.map.uuid
              }`}
            >
              {t(messageKey, { name })}
            </li>
          ))}
          {summary.hasPermissionDenied && (
            <li>{t('INPATIENT_TAG_PERMISSION_DENIED')}</li>
          )}
        </ul>
      )}
      {summary.hasPartialSuccess && (
        <p className={styles.partial}>{t('INPATIENT_TAG_PARTIAL_SUCCESS')}</p>
      )}
    </InlineNotification>
  );
};
