import { render, screen } from '@testing-library/react';
import { LocationHelp } from '../LocationHelp';

describe('LocationHelp', () => {
  it('always renders the contact-administrator line', () => {
    render(<LocationHelp />);

    expect(screen.getByTestId('location-help')).toHaveTextContent(
      "Don't see your location? Contact your administrator.",
    );
  });
});
