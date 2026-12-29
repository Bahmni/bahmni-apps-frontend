import { getReadableTextTone, sanitizeCssColor } from '../cssColors';

describe('sanitizeCssColor', () => {
  it.each([
    '#f00',
    '#ff0000',
    '#ff000080',
    '#D3D3D3',
    'rgb(1, 2, 3)',
    'rgba(1,2,3,0.5)',
    'rgb(1 2 3 / 50%)',
    'hsl(10, 20%, 30%)',
    'hsla(10deg, 20%, 30%, .5)',
    'red',
    'RebeccaPurple',
  ])('accepts %s unchanged', (value) => {
    expect(sanitizeCssColor(value)).toBe(value);
  });

  it.each([
    'url(javascript:void(0))',
    'red;background:url(x)',
    'var(--x)',
    'expression(1)',
    'rgb(1, 2, 3); color: red',
    'rgb(red, 2, 3)',
    '#ff',
    '#gggggg',
    'notacolor',
    'constructor',
    '__proto__',
    'toString',
    'hasOwnProperty',
    '',
    '   ',
    123,
    null,
    undefined,
    { color: 'red' },
  ])('rejects %p', (value) => {
    expect(sanitizeCssColor(value)).toBeNull();
  });
});

describe('getReadableTextTone', () => {
  const THRESHOLD = 0.197;

  it('a light background takes dark text, a dark one light text, an invalid one dark text', () => {
    expect(getReadableTextTone('#D3D3D3', THRESHOLD)).toBe('dark');
    expect(getReadableTextTone('#003366', THRESHOLD)).toBe('light');
    // Either side of the threshold: #757575 has luminance 0.178, #808080 has 0.216.
    expect(getReadableTextTone('#757575', THRESHOLD)).toBe('light');
    expect(getReadableTextTone('#808080', THRESHOLD)).toBe('dark');
    expect(getReadableTextTone('yellow', THRESHOLD)).toBe('dark');
    expect(getReadableTextTone('rgb(0, 51, 102)', THRESHOLD)).toBe('light');
    expect(getReadableTextTone('hsl(0, 0%, 90%)', THRESHOLD)).toBe('dark');
    expect(getReadableTextTone('not a colour', THRESHOLD)).toBe('dark');
    expect(getReadableTextTone('constructor', THRESHOLD)).toBe('dark');
    // A negative hue is the same colour as its positive equivalent (-330 deg is 30 deg, orange).
    expect(getReadableTextTone('hsl(-330, 100%, 50%)', THRESHOLD)).toBe('dark');
  });
});
