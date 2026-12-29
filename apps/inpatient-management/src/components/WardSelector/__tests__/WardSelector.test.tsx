import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { AdmissionLocationSummary } from '../../../types/ward';
import { WardSelector, WardSelectorSkeleton } from '../WardSelector';

const ward = (uuid: string, name: string): AdmissionLocationSummary =>
  ({ uuid, name }) as AdmissionLocationSummary;

const WARDS = [ward('W-GEN', 'General Ward'), ward('W-PED', 'Pediatric Ward')];

describe('WardSelector', () => {
  it('BM-WARD-02: one button per ward, in the order given, in a group named "Wards"', () => {
    render(
      <WardSelector
        wards={WARDS}
        selectedWardUuid={null}
        onSelect={jest.fn()}
      />,
    );

    expect(screen.getByRole('group', { name: 'Wards' })).toBe(
      screen.getByTestId('ward-selector-test-id'),
    );
    expect(
      screen.getAllByRole('button').map((button) => button.textContent),
    ).toEqual(['General Ward', 'Pediatric Ward']);
    expect(screen.getByTestId('ward-button-W-GEN-test-id')).toBeVisible();
  });

  it('BM-WARD-04: the selected ward is the pressed one', () => {
    render(
      <WardSelector
        wards={WARDS}
        selectedWardUuid="W-PED"
        onSelect={jest.fn()}
      />,
    );

    expect(
      screen.getByRole('button', { name: 'Pediatric Ward' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByRole('button', { name: 'General Ward' }),
    ).toHaveAttribute('aria-pressed', 'false');
  });

  it('BM-WARD-04: clicking a ward reports its uuid', async () => {
    const onSelect = jest.fn();
    render(
      <WardSelector
        wards={WARDS}
        selectedWardUuid={null}
        onSelect={onSelect}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'General Ward' }));

    expect(onSelect).toHaveBeenCalledWith('W-GEN');
  });

  it('with no wards it renders an empty group', () => {
    render(
      <WardSelector wards={[]} selectedWardUuid={null} onSelect={jest.fn()} />,
    );

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});

describe('WardSelectorSkeleton', () => {
  it('BM-WARD-01: shows three placeholders that are hidden from assistive technology', () => {
    const { container } = render(<WardSelectorSkeleton />);

    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
    ['first', 'second', 'third'].forEach((key) =>
      expect(
        screen.getByTestId(`ward-skeleton-${key}-test-id`),
      ).toBeInTheDocument(),
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
