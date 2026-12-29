import { fireEvent, render, screen } from '@testing-library/react';
import { axe } from 'jest-axe';
import { ErrorBoundary } from '../ErrorBoundary';

const Boom = () => {
  throw new Error('boom secret detail');
};

describe('ErrorBoundary', () => {
  let errorSpy: jest.SpyInstance;
  const originalLocation = globalThis.location;
  const reload = jest.fn();

  beforeEach(() => {
    errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    delete (globalThis as unknown as { location: unknown }).location;
    (globalThis as unknown as { location: { reload: () => void } }).location = {
      reload,
    };
  });

  afterEach(() => {
    errorSpy.mockRestore();
    (globalThis as unknown as { location: Location }).location =
      originalLocation;
    reload.mockClear();
  });

  it('BM-SHELL-30: shows the translated message and a Reload page button without raw error text', () => {
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    );

    expect(
      screen.getByTestId('inpatient-error-boundary-test-id'),
    ).toBeVisible();
    expect(
      screen.getByText('Something went wrong while displaying this page.'),
    ).toBeVisible();
    expect(screen.queryByText(/boom/)).toBeNull();
    expect(
      screen.getByTestId('inpatient-reload-button-test-id'),
    ).toHaveTextContent('Reload page');
  });

  it('BM-SHELL-30: the Reload page button reloads the page', () => {
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    );

    fireEvent.click(screen.getByTestId('inpatient-reload-button-test-id'));

    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('BM-SHELL-26: the error fallback has no axe violations', async () => {
    const { container } = render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    );

    expect(await axe(container)).toHaveNoViolations();
  });
});
