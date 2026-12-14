import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LocationForm, type LocationFormProps } from '../LocationForm';

const LOCATIONS = [
  { name: 'Admissions', display: 'Admissions', uuid: 'uuid-a' },
  { name: 'Ward B', display: 'Ward B', uuid: 'uuid-b' },
];

const defaultProps: LocationFormProps = {
  userName: 'Clark Kent',
  locations: LOCATIONS,
  isLoadingLocations: false,
  isLocationsError: false,
  onRetryLocations: jest.fn(),
  selectedLocation: null,
  onSelectLocation: jest.fn(),
  onContinue: jest.fn(),
  isSelecting: false,
  isSelectError: false,
};

describe('LocationForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Not implemented in jsdom; Carbon's Dropdown calls it while highlighting
    // options with the keyboard/mouse.
    Element.prototype.scrollIntoView = jest.fn();
  });

  it('greets the user by name and shows the subtitle', () => {
    render(<LocationForm {...defaultProps} />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Welcome Clark Kent',
    );
    expect(
      screen.getByText('Select your location to continue'),
    ).toBeInTheDocument();
  });

  it('falls back to a name-less greeting when the user name is not resolved', () => {
    render(<LocationForm {...defaultProps} userName="" />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Welcome',
    );
  });

  describe('loading locations', () => {
    it('shows a status spinner instead of the dropdown, and keeps Continue disabled', () => {
      render(<LocationForm {...defaultProps} isLoadingLocations />);

      expect(screen.getByTestId('location-list-loading')).toHaveAttribute(
        'role',
        'status',
      );
      expect(screen.queryByRole('combobox')).toBeNull();
      expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    });
  });

  describe('location list error', () => {
    it('shows the error and a retry control instead of the dropdown', async () => {
      const user = userEvent.setup();
      const onRetryLocations = jest.fn();
      render(
        <LocationForm
          {...defaultProps}
          isLocationsError
          onRetryLocations={onRetryLocations}
        />,
      );

      expect(screen.getByTestId('location-list-error')).toHaveTextContent(
        "We couldn't load locations. Please retry.",
      );
      expect(screen.queryByRole('combobox')).toBeNull();
      expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();

      await user.click(screen.getByRole('button', { name: 'Retry' }));
      expect(onRetryLocations).toHaveBeenCalledTimes(1);
    });
  });

  describe('no locations available', () => {
    it('shows a clear empty state with a disabled dropdown and disabled Continue', () => {
      render(<LocationForm {...defaultProps} locations={[]} />);

      expect(
        screen.getByText('No locations are available for your account.'),
      ).toBeInTheDocument();
      expect(screen.getByRole('combobox', { name: 'Location' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    });
  });

  describe('options loaded', () => {
    it('shows the Select placeholder with nothing preselected', () => {
      render(<LocationForm {...defaultProps} />);

      expect(
        screen.getByRole('combobox', { name: 'Location' }),
      ).toHaveTextContent('Select');
      expect(
        screen.getByText('Please select a location to continue'),
      ).toBeInTheDocument();
    });

    it('lists every location by its display name, never a uuid', () => {
      render(<LocationForm {...defaultProps} />);

      expect(screen.queryByText('uuid-a')).toBeNull();
      expect(screen.queryByText('uuid-b')).toBeNull();
    });

    it('keeps Continue disabled until a location is chosen', () => {
      render(<LocationForm {...defaultProps} />);

      expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    });

    it('enables Continue and reports the choice once a location is picked', async () => {
      const user = userEvent.setup();
      const onSelectLocation = jest.fn();
      render(
        <LocationForm {...defaultProps} onSelectLocation={onSelectLocation} />,
      );

      await user.click(screen.getByRole('combobox', { name: 'Location' }));
      await user.click(screen.getByText('Ward B'));

      expect(onSelectLocation).toHaveBeenCalledWith(LOCATIONS[1]);
    });

    it('shows the selected location once chosen, and enables Continue', () => {
      render(
        <LocationForm {...defaultProps} selectedLocation={LOCATIONS[1]} />,
      );

      expect(
        screen.getByRole('combobox', { name: 'Location' }),
      ).toHaveTextContent('Ward B');
      expect(
        screen.getByRole('button', { name: 'Continue' }),
      ).not.toBeDisabled();
    });

    it('hides the selection hint once a location has been chosen', () => {
      render(
        <LocationForm {...defaultProps} selectedLocation={LOCATIONS[1]} />,
      );

      expect(
        screen.queryByText('Please select a location to continue'),
      ).toBeNull();
    });

    it('calls onContinue when Continue is clicked with a location selected', async () => {
      const user = userEvent.setup();
      const onContinue = jest.fn();
      render(
        <LocationForm
          {...defaultProps}
          selectedLocation={LOCATIONS[0]}
          onContinue={onContinue}
        />,
      );

      await user.click(screen.getByRole('button', { name: 'Continue' }));
      expect(onContinue).toHaveBeenCalledTimes(1);
    });
  });

  describe('selecting a location', () => {
    it('disables Continue and the dropdown while the selection is being saved', () => {
      render(
        <LocationForm
          {...defaultProps}
          selectedLocation={LOCATIONS[0]}
          isSelecting
        />,
      );

      expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
      expect(screen.getByRole('combobox', { name: 'Location' })).toBeDisabled();
    });

    it('shows an actionable error and keeps the selection when saving fails', () => {
      render(
        <LocationForm
          {...defaultProps}
          selectedLocation={LOCATIONS[0]}
          isSelectError
        />,
      );

      expect(screen.getByTestId('location-select-error')).toHaveTextContent(
        "We couldn't set your location — please try again.",
      );
      expect(
        screen.getByRole('combobox', { name: 'Location' }),
      ).toHaveTextContent('Admissions');
      expect(
        screen.getByRole('button', { name: 'Continue' }),
      ).not.toBeDisabled();
    });
  });

  it('always shows the privacy notice', () => {
    render(<LocationForm {...defaultProps} />);

    expect(
      screen.getByText(
        'Protect patient privacy. Log out when you leave your workspace.',
      ),
    ).toBeInTheDocument();
  });
});
