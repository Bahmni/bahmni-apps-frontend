import {
  Accordion,
  AccordionItem,
  Button,
  SkeletonText,
  Tag,
  useMediaQuery,
} from '@bahmni/design-system';
import {
  getFormattedAge,
  hasPrivilege,
  mapGenderFromFhir,
  useTranslation,
} from '@bahmni/services';
import { useUserPrivilege } from '@bahmni/widgets';
import classNames from 'classnames';
import type { ReactNode } from 'react';
import { EDIT_BED_TAGS_PRIVILEGE } from '../../constants/app';
import {
  BED_DETAILS_PANEL_ID,
  BED_DETAILS_PANEL_TEST_ID,
  BED_PANEL_ERROR_TEST_ID,
  BED_PANEL_SKELETON_TEST_ID,
  TABLET_QUERY,
} from '../../constants/bed';
import { canShowEditTagsAction } from '../../domain/bedSelection';
import { InpatientDataError } from '../../domain/errors';
import { mapGenderCode } from '../../domain/patientDetails';
import { sortTagMapsByName } from '../../domain/tagColor';
import { useBedLayoutContext } from '../../hooks/useBedLayoutContext';
import { useBedPanelPatient } from '../../hooks/useBedPanelPatient';
import { useSelectedTargetBed } from '../../hooks/useSelectedTargetBed';
import type { BedTagMap } from '../../types/bedTag';
import { WardDataError } from '../WardDataError';
import { BedDetailRow } from './BedDetailRow';
import styles from './styles/BedDetailsPanel.module.scss';

export interface BedDetailsPanelSlots {
  /** Admit / Transfer / Discharge container (specs 006/007). */
  adtActions?: ReactNode;
  /** "Edit" link of spec 008; rendered only when the Edit Bed Tags condition holds (FR-BED-012). */
  editTagsAction?: ReactNode;
  /** Spec 009: the patient id and name become link buttons that open the dashboard. */
  onOpenPatientDashboard?: () => void;
}

const SKELETON_ROWS = ['id', 'name', 'age', 'gender'] as const;

/** Plain text, or a keyboard-operable button whose accessible name keeps the visible text (WCAG 2.5.3, FR-BED-032). */
const PatientValue = ({
  text,
  onOpen,
}: {
  text: string;
  onOpen?: () => void;
}) => {
  const { t } = useTranslation();
  if (!onOpen || text === '') return text;
  return (
    <Button kind="ghost" size="sm" className={styles.link} onClick={onOpen}>
      {text}{' '}
      <span className="cds--visually-hidden">
        {t('INPATIENT_LINK_OPENS_IN_NEW_TAB')}
      </span>
    </Button>
  );
};

interface PatientRowsProps
  extends Pick<BedDetailsPanelSlots, 'onOpenPatientDashboard'> {
  panel: ReturnType<typeof useBedPanelPatient>;
}

const PatientRows = ({ panel, onOpenPatientDashboard }: PatientRowsProps) => {
  const { t } = useTranslation();
  const { mode, patientUuid, demographics } = panel;
  const patient = demographics.data;
  const genderKey = mapGenderCode(
    patient?.gender ? mapGenderFromFhir(patient.gender) : null,
  );

  return (
    <>
      {patientUuid === null && mode !== 'none' && (
        <p className={styles.message}>{t('INPATIENT_BED_PANEL_NO_PATIENT')}</p>
      )}
      <dl className={styles.rows}>
        <BedDetailRow label={t('PATIENT_ID_KEY')}>
          <PatientValue
            text={patient?.identifier ?? ''}
            onOpen={onOpenPatientDashboard}
          />
        </BedDetailRow>
        <BedDetailRow label={t('PATIENT_NAME_KEY')}>
          <PatientValue
            text={patient?.fullName ?? ''}
            onOpen={onOpenPatientDashboard}
          />
        </BedDetailRow>
        <BedDetailRow label={t('AGE_KEY')}>
          {patient?.birthDate ? getFormattedAge(patient.birthDate, t) : ''}
        </BedDetailRow>
        <BedDetailRow label={t('GENDER_KEY')}>
          {genderKey ? t(genderKey) : ''}
        </BedDetailRow>
      </dl>
    </>
  );
};

/** Patient Details: skeleton while loading, a localized error with Retry per kind, or the rows (FR-BED-025/026). */
const PatientDetails = ({
  onOpenPatientDashboard,
}: Pick<BedDetailsPanelSlots, 'onOpenPatientDashboard'>) => {
  const panel = useBedPanelPatient();
  const { demographics } = panel;

  if (panel.hasInvalidBedId || panel.bedQueryError !== null) {
    return (
      <WardDataError
        error={
          panel.hasInvalidBedId
            ? new InpatientDataError('invalidInput')
            : panel.bedQueryError
        }
        onRetry={panel.retryBed}
        testId={BED_PANEL_ERROR_TEST_ID}
      />
    );
  }
  if (panel.patientUuid !== null && demographics.isError) {
    return (
      <WardDataError
        error={demographics.error}
        onRetry={() => void demographics.refetch()}
        testId={BED_PANEL_ERROR_TEST_ID}
      />
    );
  }
  if (
    panel.isBedPending ||
    (panel.patientUuid !== null && demographics.isPending)
  ) {
    return (
      <div data-testid={BED_PANEL_SKELETON_TEST_ID} aria-busy="true">
        {SKELETON_ROWS.map((row) => (
          <SkeletonText key={row} width="70%" />
        ))}
      </div>
    );
  }
  return (
    <PatientRows
      panel={panel}
      onOpenPatientDashboard={onOpenPatientDashboard}
    />
  );
};

const TagPills = ({ tagMaps }: { tagMaps: BedTagMap[] }) => {
  const { t } = useTranslation();
  const tags = sortTagMapsByName(tagMaps);
  if (tags.length === 0) return <span>{t('INPATIENT_BED_TAGS_NONE')}</span>;
  return tags.map((tag) => (
    <Tag key={tag.uuid} type="gray" size="sm">
      {tag.bedTag.name}
    </Tag>
  ));
};

const BedDetailsRows = ({
  editTagsAction,
}: Pick<BedDetailsPanelSlots, 'editTagsAction'>) => {
  const { t } = useTranslation();
  const { mode, displayed } = useBedLayoutContext();
  const { selectedBed } = useSelectedTargetBed();
  const { userPrivileges } = useUserPrivilege();
  const bed = displayed?.room.beds.find(
    (item) => item.bedId === selectedBed?.bedId,
  );
  const canEdit = canShowEditTagsAction({
    hasEditBedTagsPrivilege: hasPrivilege(
      userPrivileges,
      EDIT_BED_TAGS_PRIVILEGE,
    ),
    selectedBed,
    mode,
  });
  const status =
    selectedBed?.status === 'OCCUPIED' ? 'KEY_OCCUPIED' : 'KEY_AVAILABLE';

  return (
    <>
      <dl className={styles.rows}>
        <BedDetailRow label={t('DEPARTMENT_KEY')}>
          {selectedBed?.wardName}
        </BedDetailRow>
        <BedDetailRow label={t('LOCATION_KEY')}>
          {selectedBed?.roomName}
        </BedDetailRow>
        <BedDetailRow label={t('ROOM_BED_KEY')}>
          {selectedBed?.bedNumber}
        </BedDetailRow>
        <BedDetailRow label={t('STATUS_KEY')}>
          {selectedBed && t(status)}
        </BedDetailRow>
        <div className={styles.row}>
          <dt className={styles.label}>{t('TAGS_KEY')}</dt>
          <dd className={classNames(styles.value, styles.tagsValue)}>
            <span className={styles.tagChips}>
              {selectedBed && <TagPills tagMaps={bed?.bedTagMaps ?? []} />}
            </span>
            {canEdit && editTagsAction}
          </dd>
        </div>
      </dl>
      {bed && bed.occupantCount > 1 && (
        <p className={styles.conflict}>
          {t('INPATIENT_BED_OCCUPANT_CONFLICT')}
        </p>
      )}
    </>
  );
};

const PanelContent = ({ slots }: { slots: BedDetailsPanelSlots }) => {
  const { t } = useTranslation();
  const { mode } = useBedLayoutContext();
  const { selectedBed } = useSelectedTargetBed();

  return (
    <section
      id={BED_DETAILS_PANEL_ID}
      data-testid={BED_DETAILS_PANEL_TEST_ID}
      className={styles.panel}
      aria-label={t('INPATIENT_BED_PANEL_ARIA')}
    >
      <h2 className={styles.heading}>{t('PATIENT_DETAILS_KEY')}</h2>
      <PatientDetails onOpenPatientDashboard={slots.onOpenPatientDashboard} />
      {slots.adtActions}
      <h2 className={styles.heading}>{t('BED_DETAILS_KEY')}</h2>
      {selectedBed === null && mode !== 'bed' && (
        <p className={styles.message}>{t('INPATIENT_BED_PANEL_EMPTY')}</p>
      )}
      <BedDetailsRows editTagsAction={slots.editTagsAction} />
    </section>
  );
};

/** Patient Details and Bed Details of the selected bed or patient; an accordion on top below 1024 px (FR-BED-011). */
export const BedDetailsPanel = ({
  slots = {},
}: {
  slots?: BedDetailsPanelSlots;
}) => {
  const { t } = useTranslation();
  const isTablet = useMediaQuery(TABLET_QUERY);
  const { mode } = useBedLayoutContext();

  if (!isTablet) return <PanelContent slots={slots} />;
  return (
    <Accordion>
      <AccordionItem
        title={t('INPATIENT_BED_PANEL_ARIA')}
        open={mode !== 'none'}
      >
        <PanelContent slots={slots} />
      </AccordionItem>
    </Accordion>
  );
};
