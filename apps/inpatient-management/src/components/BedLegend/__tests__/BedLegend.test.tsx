import { render, screen, within } from '@testing-library/react';
import { setTestLanguage } from '../../../pages/__tests__/bedPageFixtures';
import { BedLegend } from '../BedLegend';

const tags = [
  { name: 'MULTITAG_KEY', color: '#00ff00' },
  { name: 'LOST_KEY', color: '#ff0000' },
  { name: 'ISOLATION_KEY', color: '#0000ff' },
  { name: 'STRICT_ISOLATION_KEY', color: '#ffff00' },
  { name: 'RESERVED_FOR_CT_KEY', color: '#ff00ff' },
];

const items = () =>
  within(screen.getByRole('list'))
    .getAllByRole('listitem')
    .map((item) => item.textContent);

afterEach(async () => {
  await setTestLanguage('en');
});

describe('BedLegend', () => {
  it('BM-BED-37: shows Available, Occupied, Selected, Current bed (with a context) and one item per configured tag captioned with its translation', async () => {
    const { unmount } = render(<BedLegend colorForTags={tags} showCurrent />);

    expect(screen.getByRole('list', { name: 'Legend' })).toBeInTheDocument();
    expect(items()).toEqual([
      'Available',
      'Occupied',
      'Selected',
      'Current bed',
      'MultiTag',
      'Lost',
      'Isolation',
      'Strict Isolation',
      'Reserved for CT',
    ]);
    unmount();

    await setTestLanguage('es');
    render(<BedLegend colorForTags={tags} showCurrent />);
    expect(items().slice(-5)).toEqual([
      'Etiquetas múltiples',
      'Perdida',
      'Aislamiento',
      'Aislamiento estricto',
      'Reservada para TC',
    ]);
  });

  it('BM-BED-38: without configured tags and without a context only the three default items remain', () => {
    render(<BedLegend colorForTags={[]} showCurrent={false} />);
    expect(items()).toEqual(['Available', 'Occupied', 'Selected']);
  });

  it('DEF-BED-08, BM-BED-08: swatches are hidden from assistive technology and carry the sanitised colour, the default for an unsafe one', () => {
    render(
      <BedLegend
        colorForTags={[
          { name: 'LOST_KEY', color: '#ff0000' },
          { name: 'ISOLATION_KEY', color: 'red;background:url(x)' },
        ]}
        showCurrent={false}
      />,
    );
    const swatches = screen
      .getAllByRole('listitem')
      .map((item) => item.querySelector('[aria-hidden="true"]') as HTMLElement);

    expect(swatches.every((swatch) => swatch !== null)).toBe(true);
    expect(swatches[3].style.getPropertyValue('--legend-swatch-color')).toBe(
      '#ff0000',
    );
    expect(swatches[4].style.getPropertyValue('--legend-swatch-color')).toBe(
      '#D3D3D3',
    );
  });
});
