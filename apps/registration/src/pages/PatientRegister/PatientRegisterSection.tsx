import { Accordion, AccordionItem, Tile } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import React from 'react';
import {
  RegistrationFormBlock,
  RegistrationFormSection,
} from '../../providers/registrationConfig/models';
import { builtInFormSections } from './formSectionMap';
import { FormControlRefs, FormControlData, FormControlGuards } from './models';
import styles from './styles/index.module.scss';

interface PatientRegisterSectionProps {
  section: RegistrationFormSection;
  blocks: RegistrationFormBlock[];
  refs: FormControlRefs;
  data: FormControlData;
  guards: FormControlGuards;
  isCollapsible: boolean;
  isExpanded: boolean;
  onToggle: () => void;
}

const PatientRegisterSection: React.FC<PatientRegisterSectionProps> = ({
  section,
  blocks,
  refs,
  data,
  guards,
  isCollapsible,
  isExpanded,
  onToggle,
}) => {
  const { t } = useTranslation();

  const renderComponent = (type: string): React.ReactNode => {
    const sectionConfig = builtInFormSections.find((s) => s.type === type);
    if (!sectionConfig) return null;
    return sectionConfig.render(refs, data, guards);
  };

  const renderBlock = (block: RegistrationFormBlock): React.ReactNode => {
    const component = renderComponent(block.type);
    if (!component) return null;

    return (
      <div key={block.type}>
        {block.label && (
          <div
            className={styles.controlTitle}
            data-testid={`control-title-${block.type}`}
          >
            <span className={styles.formSectionTitle}>{t(block.label)}</span>
          </div>
        )}
        {component}
      </div>
    );
  };

  const renderedControls = blocks
    .map((block) => renderBlock(block))
    .filter(Boolean);

  if (renderedControls.length === 0) {
    return null;
  }

  // For non-collapsible sections, render content without Accordion
  if (!isCollapsible) {
    return (
      <div className={styles.formContainer}>
        {section.label && (
          <Tile className={styles.headerTile} data-testid="section-header-tile">
            <span className={styles.sectionTitle}>{t(section.label)}</span>
          </Tile>
        )}
        <div className={styles.sectionContent} data-testid="section-content">
          {renderedControls}
        </div>
      </div>
    );
  }

  // For collapsible sections, use Accordion with externally-controlled state
  return (
    <div className={styles.formContainer}>
      <div className={styles.accordionWrapper}>
        <Accordion align="start">
          <AccordionItem
            title={section.label ? t(section.label) : ''}
            open={isExpanded}
            onHeadingClick={onToggle}
            data-testid="collapsible-accordion-item"
          >
            <div
              className={styles.sectionContent}
              data-testid="section-content"
            >
              {renderedControls}
            </div>
          </AccordionItem>
        </Accordion>
      </div>
    </div>
  );
};

export default PatientRegisterSection;
