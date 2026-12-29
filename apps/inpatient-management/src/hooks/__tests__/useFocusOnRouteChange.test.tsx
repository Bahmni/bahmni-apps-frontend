import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef } from 'react';
import { MemoryRouter, useNavigate } from 'react-router';
import { useFocusOnRouteChange } from '../useFocusOnRouteChange';

const MOUNT = '/inpatient-management';

const Harness = () => {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const navigate = useNavigate();
  useFocusOnRouteChange(headingRef);

  return (
    <>
      <h1 ref={headingRef} tabIndex={-1}>
        Heading
      </h1>
      <button
        type="button"
        onClick={() => navigate(`${MOUNT}/ward-management/beds/bed/4`)}
      >
        select bed
      </button>
      <button
        type="button"
        onClick={() => navigate(`${MOUNT}/ward-management/queues`)}
      >
        switch tab
      </button>
    </>
  );
};

const renderAt = (entry: string) =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Harness />
    </MemoryRouter>,
  );

describe('useFocusOnRouteChange', () => {
  it('BM-SHELL-28: does not move focus on the first mount (a page load is not a route change)', () => {
    renderAt('/a');

    expect(screen.getByRole('heading')).not.toHaveFocus();
  });

  it('BM-SHELL-28: moves focus to the heading when the section changes (Bed Management to Patient Queues)', async () => {
    renderAt(`${MOUNT}/ward-management/beds`);

    await userEvent.click(screen.getByRole('button', { name: 'switch tab' }));

    expect(screen.getByRole('heading')).toHaveFocus();
  });

  it('selecting a bed inside Bed Management keeps the focus on the bed, not on the heading (found live: focus jumped to the heading on every keyboard selection)', async () => {
    renderAt(`${MOUNT}/ward-management/beds`);
    const selectBed = screen.getByRole('button', { name: 'select bed' });

    await userEvent.click(selectBed);

    expect(selectBed).toHaveFocus();
    expect(screen.getByRole('heading')).not.toHaveFocus();
  });
});
