import { render, screen } from '@testing-library/react';
import {
  availableBed,
  occupiedBed,
  patientRef,
  setTestLanguage,
  tagMap,
} from '../../../pages/__tests__/bedPageFixtures';
import type { ColorForTag } from '../../../providers/inpatientConfig/models';
import { BedCell } from '../BedCell';

const renderCell = (
  bed = availableBed(1),
  flags: {
    isSelected?: boolean;
    isCurrent?: boolean;
    colorForTags?: ColorForTag[];
  } = {},
) =>
  render(
    <BedCell
      bed={bed}
      isSelected={flags.isSelected ?? false}
      isCurrent={flags.isCurrent ?? false}
      colorForTags={flags.colorForTags ?? []}
      onSelect={jest.fn()}
    />,
  );

const colorOf = () =>
  screen
    .getByRole('button')
    .parentElement?.style.getPropertyValue('--bed-tag-color');

describe('BedCell', () => {
  it('BM-BED-03: an occupied bed shows its identifier, or the word "Occupied" without one, with matching accessible names', () => {
    const { unmount } = renderCell(
      occupiedBed(2, patientRef('P2', { identifier: 'ABC200002' })),
    );
    expect(
      screen.getByRole('button', {
        name: 'Bed G2, occupied by patient ABC200002',
      }),
    ).toHaveTextContent('ABC200002');
    unmount();

    renderCell(occupiedBed(2, patientRef('P2', { identifier: null })));
    const button = screen.getByRole('button', { name: 'Bed G2, occupied' });
    expect(button).toHaveTextContent('Occupied');
  });

  it('FR-BED-002: an occupied bed that has no patient record still reads "Occupied"', () => {
    renderCell(occupiedBed(9, null));

    expect(
      screen.getByRole('button', { name: 'Bed G9, occupied' }),
    ).toHaveTextContent('Occupied');
  });

  it('DEF-BED-01, BM-BED-04: available and occupied differ by visible text, icon and accessible name, not by colour', () => {
    const { unmount } = renderCell(availableBed(1));
    const free = screen.getByRole('button', { name: 'Bed G1, available' });
    expect(free).toHaveTextContent('G1');
    expect(free).toHaveTextContent('Available');
    expect(free.querySelector('svg[data-icon="bed"]')).not.toBeNull();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    // The default look: no tag styling, no selection ring, no occupied fill.
    expect(free.parentElement).toHaveClass('available');
    expect(free.parentElement).not.toHaveClass('taggedFill');
    expect(free.parentElement).not.toHaveClass('occupied');
    expect(free.parentElement).not.toHaveClass('selected');
    expect(free.parentElement).not.toHaveClass('current');
    expect(screen.queryByTestId('bed-1-tag-marker-test-id')).toBeNull();
    expect(colorOf()).toBe('');
    unmount();

    renderCell(occupiedBed(2, patientRef('P2', { identifier: 'ABC200002' })));
    const taken = screen.getByRole('button', { name: /occupied/ });
    expect(taken).toHaveTextContent('ABC200002');
    expect(taken).not.toHaveTextContent('Available');
    expect(taken.querySelector('svg[data-icon="user"]')).not.toBeNull();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(taken.parentElement).toHaveClass('occupied');
    expect(taken.parentElement).not.toHaveClass('available');
    expect(taken.parentElement).not.toHaveClass('taggedFill');
    expect(taken.parentElement).not.toHaveClass('selected');
    expect(taken.parentElement).not.toHaveClass('current');
    expect(screen.queryByTestId('bed-2-tag-marker-test-id')).toBeNull();
  });

  it('BM-BED-26: more than one occupant adds the warning glyph and the conflict suffix to the accessible name', () => {
    renderCell(occupiedBed(5, patientRef('P5'), { occupantCount: 2 }));
    const button = screen.getByRole('button', {
      name: /More than one patient is assigned to this bed/,
    });
    expect(
      button.querySelector('svg[data-icon="triangle-exclamation"]'),
    ).not.toBeNull();
  });

  it('DEF-BED-23, BM-BED-66: the button title equals its accessible name', () => {
    renderCell(occupiedBed(2, patientRef('P2', { identifier: 'ABC200002' })));
    const button = screen.getByRole('button');
    expect(button.getAttribute('title')).toBe(
      button.getAttribute('aria-label'),
    );
    expect(button.getAttribute('title')).toBe(
      'Bed G2, occupied by patient ABC200002',
    );
  });

  it('DEF-BED-05, BM-BED-16: the selected bed is pressed, the current bed is marked, and a bed can be both', () => {
    const { unmount } = renderCell(availableBed(1));
    expect(screen.getByRole('button')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button')).not.toHaveAttribute('aria-current');
    unmount();

    renderCell(availableBed(1), { isSelected: true, isCurrent: true });
    const button = screen.getByRole('button', {
      name: /Current bed of the selected patient/,
    });
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(button).toHaveAttribute('aria-current', 'true');
    expect(button.parentElement).toHaveClass('selected', 'current');
  });

  describe('tags', () => {
    const lost = [{ name: 'LOST_KEY', color: '#ff0000' }];

    afterEach(async () => {
      await setTestLanguage('en');
    });

    it('DEF-BED-03, BM-BED-06: a tagged available bed takes the configured colour with a readable tone, keeps its status text and names the tag', () => {
      renderCell(availableBed(1, { bedTagMaps: [tagMap('Lost')] }), {
        colorForTags: lost,
      });

      const button = screen.getByRole('button', { name: /Tags: Lost$/ });
      expect(button).toHaveTextContent('Available');
      expect(colorOf()).toBe('#ff0000');
      expect(button.parentElement).toHaveClass('taggedFill', 'toneDark');
    });

    it('DEF-BED-07, BM-BED-07: in a Spanish UI a tag still matches the configured key by its English text', async () => {
      await setTestLanguage('es');
      renderCell(availableBed(1, { bedTagMaps: [tagMap('Lost')] }), {
        colorForTags: lost,
      });

      expect(colorOf()).toBe('#ff0000');
    });

    it('a configured colour that is not a safe CSS colour is replaced by the default grey', () => {
      renderCell(availableBed(1, { bedTagMaps: [tagMap('Lost')] }), {
        colorForTags: [{ name: 'LOST_KEY', color: 'url(javascript:void(0))' }],
      });

      expect(colorOf()).toBe('#D3D3D3');
    });

    it('DEF-BED-28, BM-BED-61: a tagged occupied bed keeps its occupied look and identifier and shows the tag colour as a marker; the same bed available gets the grey fill', () => {
      const tagged = { bedTagMaps: [tagMap('Isolation')] };
      const { unmount } = renderCell(
        occupiedBed(2, patientRef('P2', { identifier: 'ABC200002' }), tagged),
      );
      const button = screen.getByRole('button', { name: /Tags: Isolation$/ });
      expect(button).toHaveTextContent('ABC200002');
      expect(button.parentElement).toHaveClass('occupied');
      expect(button.parentElement).not.toHaveClass('taggedFill');
      expect(
        screen.getByTestId('bed-2-tag-marker-test-id'),
      ).toBeInTheDocument();
      expect(colorOf()).toBe('#D3D3D3');
      unmount();

      renderCell(availableBed(2, tagged));
      expect(screen.getByRole('button').parentElement).toHaveClass(
        'taggedFill',
        'toneDark',
      );
      expect(screen.queryByTestId('bed-2-tag-marker-test-id')).toBeNull();
      expect(colorOf()).toBe('#D3D3D3');
    });
  });
});
