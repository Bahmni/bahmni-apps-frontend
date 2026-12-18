import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { AppLayout } from '../AppLayout';

// The distro mounts the app at /inpatient-management/* (distro/src/app/app.tsx); the tests mount it the same way.
const MOUNT = '/inpatient-management';

jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  UserGlobalAction: () => <div data-testid="user-global-action-test-id" />,
}));

jest.mock('../../../providers/inpatientConfig', () => ({
  useInpatientConfig: () => ({
    inpatientConfig: { enableIPDFeature: true },
    isLoading: false,
    error: null,
  }),
}));

jest.mock('../../../constants/app', () => ({
  ...jest.requireActual('../../../constants/app'),
  IPD_CARE_URL: '//evil.example.com/care',
}));

describe('AppLayout IPD Care with an unsafe target', () => {
  const originalLocation = globalThis.location;
  const assign = jest.fn();

  beforeEach(() => {
    delete (globalThis as unknown as { location: unknown }).location;
    (
      globalThis as unknown as {
        location: { assign: jest.Mock; origin: string };
      }
    ).location = { assign, origin: 'https://bahmni.example.org' };
  });

  afterEach(() => {
    (globalThis as unknown as { location: Location }).location =
      originalLocation;
  });

  it('BM-SHELL-21: a target outside this origin never reaches location.assign', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={[`${MOUNT}/ward-management/queues`]}>
        <Routes>
          <Route
            path={`${MOUNT}/*`}
            element={
              <Routes>
                <Route element={<AppLayout />}>
                  <Route path="/ward-management/queues" element={<div />} />
                </Route>
              </Routes>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(screen.getByTestId('sidenav-item-ipd-care'));

    expect(assign).not.toHaveBeenCalled();
  });
});
