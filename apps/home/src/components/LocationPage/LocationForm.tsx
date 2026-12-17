import {
  Button,
  Dropdown,
  InlineNotification,
  Loading,
} from '@bahmni/design-system';
import { useTranslation, type UserLocation } from '@bahmni/services';
import { ArrowRight, Locked } from '@carbon/icons-react';
import React from 'react';
import styles from './styles/LocationForm.module.scss';

export interface LocationFormProps {
  /** The signed-in user's display name, for the "Welcome <name>" greeting. */
  userName: string;
  locations: UserLocation[];
  isLoadingLocations: boolean;
  isLocationsError: boolean;
  onRetryLocations: () => void;
  selectedLocation: UserLocation | null;
  onSelectLocation: (location: UserLocation) => void;
  onContinue: () => void;
  isSelecting: boolean;
  isSelectError: boolean;
}

export const LocationForm: React.FC<LocationFormProps> = ({
  userName,
  locations,
  isLoadingLocations,
  isLocationsError,
  onRetryLocations,
  selectedLocation,
  onSelectLocation,
  onContinue,
  isSelecting,
  isSelectError,
}) => {
  const { t } = useTranslation();

  const isEmpty =
    !isLoadingLocations && !isLocationsError && locations.length === 0;
  const canContinue =
    selectedLocation !== null &&
    !isLoadingLocations &&
    !isLocationsError &&
    !isEmpty &&
    !isSelecting;

  return (
    <div className={styles.form} data-testid="location-form">
      <h1 className={styles.title}>
        {userName
          ? t('HOME_LOCATION_TITLE', { name: userName })
          : t('HOME_LOCATION_TITLE_GENERIC')}
      </h1>
      <p className={styles.subtitle}>{t('HOME_LOCATION_SUBTITLE')}</p>

      <div className={styles.field}>
        {isLocationsError ? (
          <>
            <InlineNotification
              kind="error"
              lowContrast
              hideCloseButton
              title={t('HOME_LOCATION_LIST_ERROR_TITLE')}
              subtitle={t('HOME_LOCATION_LIST_ERROR_MESSAGE')}
              testId="location-list-error"
            />
            <Button
              className={styles.retry}
              kind="tertiary"
              size="sm"
              onClick={onRetryLocations}
              testId="location-list-retry"
            >
              {t('HOME_LOCATION_RETRY')}
            </Button>
          </>
        ) : isLoadingLocations ? (
          <div
            className={styles.loadingLocations}
            role="status"
            data-testid="location-list-loading"
          >
            <Loading
              withOverlay={false}
              small
              description={t('HOME_LOCATION_LOADING')}
              testId="location-list-spinner"
            />
          </div>
        ) : (
          <Dropdown
            id="location-select"
            titleText={t('HOME_LOCATION_LABEL')}
            label={t('HOME_LOCATION_PLACEHOLDER')}
            items={locations}
            itemToString={(item: UserLocation | null) =>
              item?.display ?? item?.name ?? ''
            }
            selectedItem={selectedLocation}
            onChange={({
              selectedItem,
            }: {
              selectedItem: UserLocation | null;
            }) => {
              if (selectedItem) {
                onSelectLocation(selectedItem);
              }
            }}
            disabled={isEmpty || isSelecting}
            helperText={
              isEmpty
                ? t('HOME_LOCATION_EMPTY')
                : selectedLocation === null
                  ? t('HOME_LOCATION_SELECT_HINT')
                  : undefined
            }
            size="lg"
            data-testid="location-dropdown"
          />
        )}
      </div>

      {isSelectError && (
        <InlineNotification
          className={styles.selectError}
          kind="error"
          lowContrast
          hideCloseButton
          title={t('HOME_LOCATION_SELECT_ERROR_TITLE')}
          subtitle={t('HOME_LOCATION_SELECT_ERROR_MESSAGE')}
          testId="location-select-error"
        />
      )}

      <Button
        className={styles.submit}
        kind="primary"
        size="lg"
        renderIcon={ArrowRight}
        testId="location-continue"
        disabled={!canContinue}
        onClick={onContinue}
      >
        {t('HOME_LOCATION_CONTINUE')}
      </Button>

      <p className={styles.privacy}>
        <Locked size={16} aria-hidden="true" />
        <span>{t('HOME_LOGIN_PRIVACY_NOTICE')}</span>
      </p>
    </div>
  );
};
