import { Accordion, AccordionItem, Tile } from '@bahmni/design-system';
import { useTranslation, useEncounterSessionStore } from '@bahmni/services';
import { getWidget } from '@bahmni/widgets';
import React, { Suspense } from 'react';
import { ControlConfig, DashboardSectionConfig } from '../../pages/models';
import styles from './styles/DashboardSection.module.scss';

export interface DashboardSectionProps {
  section: DashboardSectionConfig;
  ref: React.RefObject<HTMLDivElement | null>;
  episodeOfCareUuids: string[];
  encounterUuids: string[];
  visitUuids: string[];
}

const DashboardSection: React.FC<DashboardSectionProps> = ({
  section,
  ref,
  episodeOfCareUuids,
  encounterUuids,
  visitUuids,
}) => {
  const { t } = useTranslation();
  const { matchReasons, canEditOrCreate, activeEncounter } =
    useEncounterSessionStore();
  const noActiveVisit = matchReasons.includes('NO_ACTIVE_VISIT');
  const activeEncounterMatched = matchReasons.includes('MATCHED');
  const isSessionMatched = matchReasons.includes('MATCHED');
  const activeEncounterUuid = isSessionMatched
    ? (activeEncounter?.id ?? null)
    : null;

  const renderControl = (
    control: ControlConfig,
    index: number,
    totalControls: number,
  ) => {
    const WidgetComponent = getWidget(control.type);

    if (!WidgetComponent) {
      return (
        <div key={`${control.type}-${index}`} className={styles.widgetError}>
          <p>{t('CONTROL_NOT_FOUND', { type: control.type })}</p>
        </div>
      );
    }

    const showDivider = index < totalControls - 1;
    return (
      <React.Fragment key={`${control.type}-${index}`}>
        <Suspense
          fallback={
            <div className={styles.widgetLoading}>
              {t('INITIALIZING_CONTROL')}
            </div>
          }
        >
          <WidgetComponent
            config={control.config}
            episodeOfCareUuids={episodeOfCareUuids}
            encounterUuids={encounterUuids}
            visitUuids={visitUuids}
            disableActions={noActiveVisit}
            canEditOrCreate={canEditOrCreate}
            activeEncounterUuid={activeEncounterUuid}
            activeEncounter={activeEncounter}
            activeEncounterMatched={activeEncounterMatched}
          />
        </Suspense>
        {showDivider && <div className={styles.divider} />}
      </React.Fragment>
    );
  };

  const renderSectionContent = (section: DashboardSectionConfig) => {
    if (!section.controls || section.controls.length === 0) {
      return (
        <div className={styles.noContent}>{t('NO_CONFIGURED_CONTROLS')}</div>
      );
    }
    return (
      <>
        {section.controls.map((control, index) =>
          renderControl(control, index, section.controls.length),
        )}
      </>
    );
  };

  if (section.pinned) {
    return (
      <div
        id={`section-${section.id}`}
        ref={ref}
        className={styles.pinnedWrapper}
        data-testid={`dashboard-section-wrapper-${section.name}`}
      >
        <Accordion align="start">
          <AccordionItem
            title={t(section.translationKey ?? section.name)}
            className={styles.customAccordianItem}
            testId={`dashboard-section-accordion-${section.name}`}
            open
          >
            {renderSectionContent(section)}
          </AccordionItem>
        </Accordion>
      </div>
    );
  }

  return (
    <div
      id={`section-${section.id}`}
      ref={ref}
      className={styles.sectionWrapper}
      data-testid={`dashboard-section-wrapper-${section.name}`}
    >
      <Tile
        id={`section-${section.id}`}
        className={styles.sectionName}
        data-testid={`dashboard-section-tile-${section.name}`}
      >
        <p>{t(section.translationKey ?? section.name)}</p>
      </Tile>
      {renderSectionContent(section)}
    </div>
  );
};

export default DashboardSection;
