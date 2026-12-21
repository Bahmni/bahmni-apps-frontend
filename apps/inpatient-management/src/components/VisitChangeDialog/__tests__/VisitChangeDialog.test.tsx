import { render, screen } from '@testing-library/react';
import { VisitChangeDialog } from '../VisitChangeDialog';

const renderDialog = (visitType = 'OPD') => {
  const props = {
    open: true,
    visitType,
    defaultVisitType: 'IPD',
    onYes: jest.fn(),
    onContinue: jest.fn(),
    onClose: jest.fn(),
  };
  render(<VisitChangeDialog {...props} />);
  return props;
};

describe('VisitChangeDialog', () => {
  it('BM-ADMIT-13: asks "Current visit type is OPD, Do you want to close it and start a new IPD visit?" with both names bold and the Yes, Continue and close controls, but no Cancel button', () => {
    renderDialog();

    const dialog = screen.getByRole('dialog', { name: 'Visit change' });
    expect(dialog).toHaveTextContent(
      'Current visit type is OPD, Do you want to close it and start a new IPD visit?',
    );
    expect(
      Array.from(dialog.querySelectorAll('strong')).map((el) => el.textContent),
    ).toEqual(['OPD', 'IPD']);
    expect(screen.getByRole('button', { name: 'Yes' })).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Continue with current Visit' }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Close' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
  });
});
