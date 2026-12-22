import { CommandPaletteProvider } from '@bahmni/command-palette-app';
import {
  ActivePractitionerProvider,
  LocationProvider,
  UserActionProvider,
  UserPrivilegeProvider,
} from '@bahmni/widgets';
import React from 'react';
import { Outlet } from 'react-router';

/**
 * Wraps the routes that need a logged-in user. These providers fetch the
 * current user, privileges and locations as soon as they mount, and an
 * unauthenticated 401 on any of those sends the browser to the login page - so
 * the login route must stay outside this layout.
 */
export const AuthenticatedLayout: React.FC = () => (
  <CommandPaletteProvider>
    <ActivePractitionerProvider>
      <UserPrivilegeProvider>
        <UserActionProvider>
          <LocationProvider>
            <Outlet />
          </LocationProvider>
        </UserActionProvider>
      </UserPrivilegeProvider>
    </ActivePractitionerProvider>
  </CommandPaletteProvider>
);
