import { Modal } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import { DIALOG_PORTAL_ID } from '../../constants/admit';
import { BED_TAG_IDS, BED_TAG_TEST_IDS } from '../../constants/bedTags';
import { useBedTagsDialog } from '../../hooks/useBedTagsDialog';
import type { BedLayoutItem } from '../../types/ward';
import { BedTagsFailures } from './BedTagsFailures';
import { BedTagsLoadState } from './BedTagsLoadState';
import { BedTagsPicker } from './BedTagsPicker';
import styles from './styles/BedTagsDialog.module.scss';

interface BedTagsDialogProps {
  bed: BedLayoutItem & { bedId: number };
  wardUuid: string;
  wardName: string;
  roomName: string;
  onClose: () => void;
}

/** "Bed# G1, Location: ..., Dept: ...": which bed is being tagged (legacy `editTags.html:8-14`). */
const BedContext = ({
  bedNumber,
  roomName,
  wardName,
}: {
  bedNumber: string | null;
  roomName: string;
  wardName: string;
}) => {
  const { t } = useTranslation();
  return (
    <div className={styles.context}>
      <span>
        {t('BED_KEY')} {bedNumber}
      </span>
      <span>
        {t('LOCATION_KEY')} {roomName}
      </span>
      <span>
        {t('DEPT_KEY')} {wardName}
      </span>
    </div>
  );
};

/**
 * "Bed Tagging" (FR-TAG-003..015): the bed's context, the tags as quick buttons and chips, the type-ahead, Update and
 * Cancel. While an update runs every control is inert; Cancel, close and Escape only close when nothing is running.
 */
export const BedTagsDialog = ({
  bed,
  wardUuid,
  wardName,
  roomName,
  onClose,
}: BedTagsDialogProps) => {
  const { t } = useTranslation();
  const dialog = useBedTagsDialog({ bed, wardUuid, onClose });
  const { tags, isUpdating } = dialog;

  return (
    <Modal
      open
      size="md"
      className={styles.dialog}
      id={BED_TAG_IDS.dialog}
      testId={BED_TAG_TEST_IDS.dialog}
      portalId={DIALOG_PORTAL_ID}
      modalHeading={t('BED_TAGGING_KEY')}
      closeButtonLabel={t('INPATIENT_TAG_CLOSE_LABEL')}
      primaryButtonText={t('UPDATE_KEY')}
      secondaryButtonText={t('CANCEL_KEY')}
      primaryButtonDisabled={tags.isPending || tags.isError}
      loadingStatus={isUpdating ? 'active' : 'inactive'}
      loadingDescription={t('UPDATE_KEY')}
      preventCloseOnClickOutside
      onRequestSubmit={() => void dialog.submit()}
      onSecondarySubmit={dialog.cancel}
      onRequestClose={isUpdating ? undefined : dialog.cancel}
    >
      <BedContext
        bedNumber={bed.bedNumber}
        roomName={roomName}
        wardName={wardName}
      />
      <BedTagsLoadState
        isPending={tags.isPending}
        isError={tags.isError}
        onRetry={() => void tags.refetch()}
      />
      {tags.isSuccess && (
        <>
          {tags.data.length === 0 && (
            <p
              className={styles.status}
              role="status"
              data-testid={BED_TAG_TEST_IDS.empty}
            >
              {t('INPATIENT_TAG_NO_TAGS_CONFIGURED')}
            </p>
          )}
          <BedTagsPicker
            tags={tags.data}
            draft={dialog.draft}
            suggestions={dialog.suggestions}
            disabled={isUpdating}
            inputDisabled={tags.data.length === 0}
            onAdd={dialog.addTag}
            onRemove={dialog.removeTag}
          />
        </>
      )}
      {dialog.summary && <BedTagsFailures summary={dialog.summary} />}
      {isUpdating && (
        <p
          className={styles.status}
          role="status"
          data-testid={BED_TAG_TEST_IDS.updating}
        >
          {t('INPATIENT_TAG_UPDATING')}
        </p>
      )}
    </Modal>
  );
};
