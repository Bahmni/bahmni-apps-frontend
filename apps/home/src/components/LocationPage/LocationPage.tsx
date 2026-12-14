import { Loading } from '@bahmni/design-system';
import {
  getSessionLocationState,
  HOME_ROUTE_PATH,
  LOGIN_ROUTE_PATH,
  useTranslation,
  type UserLocation,
} from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { useCurrentUserName } from '../../hooks/useCurrentUserName';
import { useLoginBranding } from '../../hooks/useLoginBranding';
import { useLoginLocations } from '../../hooks/useLoginLocations';
import { useSelectLocation } from '../../hooks/useSelectLocation';
import { LoginFooter } from '../LoginPage/LoginFooter';
import { LoginHeader } from '../LoginPage/LoginHeader';
// Reuses the login page's own page/card/spinner layout instead of
// duplicating it: both pages share the same header/card/footer chrome by
// design (see BAH-5343's discovery doc).
import styles from '../LoginPage/styles/LoginPage.module.scss';
import { LocationForm } from './LocationForm';
import { LocationHelp } from './LocationHelp';

export const LocationPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [selectedLocation, setSelectedLocation] = useState<UserLocation | null>(
    null,
  );

  // Decides, from the server-side session rather than the location cookie,
  // whether this visitor belongs on this page at all (AC 15 and the
  // unauthenticated case). The lookup never rejects, so there is nothing to
  // branch on besides its resolved value.
  const { data: gate, isPending: isGatePending } = useQuery({
    queryKey: ['location', 'sessionGate'],
    queryFn: getSessionLocationState,
    gcTime: 0,
  });
  const { data: branding } = useLoginBranding();
  // Only fetched once the gate confirms the visitor belongs on this page, so
  // an expired session doesn't race the gate's own redirect with requests
  // that would otherwise trigger the global 401 handler's redirect to the
  // legacy login page.
  const isLocationPageActive =
    gate?.authenticated === true && !gate.hasLocation;
  const { data: currentUser } = useCurrentUserName({
    enabled: isLocationPageActive,
  });
  const userName = currentUser?.displayName ?? '';
  const {
    data: locations = [],
    isLoading: isLoadingLocations,
    isError: isLocationsError,
    refetch: refetchLocations,
  } = useLoginLocations({ enabled: isLocationPageActive });
  const {
    selectLocation,
    isSelecting,
    isError: isSelectError,
    resetError,
  } = useSelectLocation(currentUser?.username ?? '');

  useEffect(() => {
    if (!gate) {
      return;
    }
    if (!gate.authenticated) {
      navigate(LOGIN_ROUTE_PATH, { replace: true });
    } else if (gate.hasLocation) {
      navigate(HOME_ROUTE_PATH, { replace: true });
    }
  }, [gate, navigate]);

  // The form stays hidden while the gate is still deciding, and for the two
  // outcomes that redirect away, so it never flashes before the navigation.
  const isCheckingGate =
    isGatePending ||
    gate?.authenticated === false ||
    gate?.hasLocation === true;

  const handleContinue = () => {
    if (selectedLocation) {
      selectLocation(selectedLocation);
    }
  };

  const handleSelectLocation = (newLocation: UserLocation) => {
    resetError();
    setSelectedLocation(newLocation);
  };

  return (
    <div className={styles.page}>
      <LoginHeader logoUrl={branding?.logo} />
      <main className={styles.main}>
        <div className={styles.centered}>
          <div
            className={`${styles.card} ${isCheckingGate ? styles.cardChecking : ''}`}
            aria-busy={isCheckingGate}
            data-testid="location-card"
          >
            {!isCheckingGate && (
              <LocationForm
                userName={userName}
                locations={locations}
                isLoadingLocations={isLoadingLocations}
                isLocationsError={isLocationsError}
                onRetryLocations={() => refetchLocations()}
                selectedLocation={selectedLocation}
                onSelectLocation={handleSelectLocation}
                onContinue={handleContinue}
                isSelecting={isSelecting}
                isSelectError={isSelectError}
              />
            )}
            {isCheckingGate && (
              <div className={styles.spinner}>
                <Loading
                  withOverlay={false}
                  role="status"
                  description={t('HOME_LOCATION_LOADING')}
                  testId="location-gate-spinner"
                />
              </div>
            )}
          </div>
          <div className={styles.helpSlot}>
            <LocationHelp />
          </div>
        </div>
      </main>
      <LoginFooter />
    </div>
  );
};
