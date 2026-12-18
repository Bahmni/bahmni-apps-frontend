import { render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { MemoryRouter } from 'react-router';
import { useFocusOnRouteChange } from '../useFocusOnRouteChange';

const Harness = () => {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useFocusOnRouteChange(headingRef);

  return (
    <h1 ref={headingRef} tabIndex={-1}>
      Heading
    </h1>
  );
};

describe('useFocusOnRouteChange', () => {
  it('BM-SHELL-28: does not move focus on the first mount (a page load is not a route change)', () => {
    render(
      <MemoryRouter initialEntries={['/a']}>
        <Harness />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading')).not.toHaveFocus();
  });
});
