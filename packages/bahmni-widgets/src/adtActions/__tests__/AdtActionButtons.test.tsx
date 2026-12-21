import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AdtActionButtons } from '../AdtActionButtons';
import type { AdtActionControls } from '../models';
import { addAdtTexts } from './__mocks__/adtTexts';

beforeAll(addAdtTexts);

const controls = (
  overrides: Partial<AdtActionControls> = {},
): AdtActionControls => ({
  enabled: true,
  reason: null,
  showVisitCheckError: false,
  ...overrides,
});

const renderButtons = (
  state: AdtActionControls,
  extra: { isPending?: boolean } = {},
) => {
  const props = {
    controls: state,
    isPending: false,
    onAdmit: jest.fn(),
    onRetryVisitCheck: jest.fn(),
    ...extra,
  };
  render(<AdtActionButtons {...props} />);
  return props;
};

describe('AdtActionButtons', () => {
  it('FR-ADMIT-002: Admit calls onAdmit, and Transfer and Discharge without a slot are rendered disabled', async () => {
    const props = renderButtons(controls());

    await userEvent.click(screen.getByRole('button', { name: 'Admit' }));

    expect(props.onAdmit).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Transfer' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Discharge' })).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Admit' }).getAttribute('id'),
    ).toBe('adt-admit-button');
  });

  it('FR-ADMIT-035: a disabled Admit is described by the one reason text', () => {
    renderButtons(controls({ enabled: false, reason: 'noBedSelected' }));

    const admit = screen.getByRole('button', { name: 'Admit' });
    expect(admit).toBeDisabled();
    expect(admit).toHaveAttribute('aria-describedby', 'adt-admit-reason');
    expect(document.getElementById('adt-admit-reason')).toHaveTextContent(
      'Please select a bed to admit patient',
    );
  });

  it('FR-ADMIT-017: while a chain runs Admit is busy', () => {
    renderButtons(controls(), { isPending: true });

    expect(screen.getByRole('button', { name: /Admit/ })).toHaveAttribute(
      'aria-busy',
      'true',
    );
  });

  it('FR-ADMIT-006: the visit-check error offers Retry', async () => {
    const props = renderButtons(controls({ showVisitCheckError: true }));

    expect(
      screen.getByText("Could not check the patient's current visit."),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(props.onRetryVisitCheck).toHaveBeenCalledTimes(1);
  });

  it('BM-XFER-16: a sibling slot with isPending shows its loading state and aria-busy; the other sibling keeps its label', () => {
    render(
      <AdtActionButtons
        controls={controls()}
        isPending={false}
        onAdmit={jest.fn()}
        onRetryVisitCheck={jest.fn()}
        transfer={{ onClick: jest.fn(), enabled: true, isPending: true }}
        discharge={{ onClick: jest.fn(), enabled: true }}
      />,
    );

    const transfer = screen.getByRole('button', { name: /Transfer/ });
    expect(transfer).toHaveAttribute('aria-busy', 'true');
    expect(transfer).toHaveTextContent('Transfer');
    const discharge = screen.getByRole('button', { name: 'Discharge' });
    expect(discharge).not.toHaveAttribute('aria-busy');
  });
});
