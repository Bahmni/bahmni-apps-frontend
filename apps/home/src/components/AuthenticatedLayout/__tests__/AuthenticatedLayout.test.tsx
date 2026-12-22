import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { AuthenticatedLayout } from '../AuthenticatedLayout';

// jest.mock factories may only reference variables prefixed with `mock`, and
// are hoisted above imports, so this has to be a function declaration.
function mockProvider(testId: string) {
  const Provider = ({ children }: { children?: React.ReactNode }) => (
    <div data-testid={testId}>{children}</div>
  );
  Provider.displayName = testId;
  return Provider;
}

jest.mock('@bahmni/command-palette-app', () => ({
  CommandPaletteProvider: mockProvider('command-palette-provider'),
}));

jest.mock('@bahmni/widgets', () => ({
  ActivePractitionerProvider: mockProvider('active-practitioner-provider'),
  UserPrivilegeProvider: mockProvider('user-privilege-provider'),
  UserActionProvider: mockProvider('user-action-provider'),
  LocationProvider: mockProvider('location-provider'),
}));

describe('AuthenticatedLayout', () => {
  const renderLayout = () =>
    render(
      <MemoryRouter>
        <Routes>
          <Route element={<AuthenticatedLayout />}>
            <Route path="/" element={<div data-testid="child-route" />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

  it('renders the matched child route', () => {
    renderLayout();

    expect(screen.getByTestId('child-route')).toBeInTheDocument();
  });

  it('wraps the child route in the user-scoped providers', () => {
    renderLayout();

    const child = screen.getByTestId('child-route');
    [
      'command-palette-provider',
      'active-practitioner-provider',
      'user-privilege-provider',
      'user-action-provider',
      'location-provider',
    ].forEach((providerId) => {
      expect(screen.getByTestId(providerId)).toContainElement(child);
    });
  });
});
