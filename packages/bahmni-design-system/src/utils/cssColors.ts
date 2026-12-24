/** The CSS named colours as [r, g, b] (CSS Color Module 4), used to validate and to read a colour name. */
export const CSS_NAMED_COLORS: Readonly<
  Record<string, readonly [number, number, number]>
> = {
  aliceblue: [240, 248, 255],
  antiquewhite: [250, 235, 215],
  aqua: [0, 255, 255],
  aquamarine: [127, 255, 212],
  azure: [240, 255, 255],
  beige: [245, 245, 220],
  bisque: [255, 228, 196],
  black: [0, 0, 0],
  blanchedalmond: [255, 235, 205],
  blue: [0, 0, 255],
  blueviolet: [138, 43, 226],
  brown: [165, 42, 42],
  burlywood: [222, 184, 135],
  cadetblue: [95, 158, 160],
  chartreuse: [127, 255, 0],
  chocolate: [210, 105, 30],
  coral: [255, 127, 80],
  cornflowerblue: [100, 149, 237],
  cornsilk: [255, 248, 220],
  crimson: [220, 20, 60],
  cyan: [0, 255, 255],
  darkblue: [0, 0, 139],
  darkcyan: [0, 139, 139],
  darkgoldenrod: [184, 134, 11],
  darkgray: [169, 169, 169],
  darkgreen: [0, 100, 0],
  darkgrey: [169, 169, 169],
  darkkhaki: [189, 183, 107],
  darkmagenta: [139, 0, 139],
  darkolivegreen: [85, 107, 47],
  darkorange: [255, 140, 0],
  darkorchid: [153, 50, 204],
  darkred: [139, 0, 0],
  darksalmon: [233, 150, 122],
  darkseagreen: [143, 188, 143],
  darkslateblue: [72, 61, 139],
  darkslategray: [47, 79, 79],
  darkslategrey: [47, 79, 79],
  darkturquoise: [0, 206, 209],
  darkviolet: [148, 0, 211],
  deeppink: [255, 20, 147],
  deepskyblue: [0, 191, 255],
  dimgray: [105, 105, 105],
  dimgrey: [105, 105, 105],
  dodgerblue: [30, 144, 255],
  firebrick: [178, 34, 34],
  floralwhite: [255, 250, 240],
  forestgreen: [34, 139, 34],
  fuchsia: [255, 0, 255],
  gainsboro: [220, 220, 220],
  ghostwhite: [248, 248, 255],
  gold: [255, 215, 0],
  goldenrod: [218, 165, 32],
  gray: [128, 128, 128],
  green: [0, 128, 0],
  greenyellow: [173, 255, 47],
  grey: [128, 128, 128],
  honeydew: [240, 255, 240],
  hotpink: [255, 105, 180],
  indianred: [205, 92, 92],
  indigo: [75, 0, 130],
  ivory: [255, 255, 240],
  khaki: [240, 230, 140],
  lavender: [230, 230, 250],
  lavenderblush: [255, 240, 245],
  lawngreen: [124, 252, 0],
  lemonchiffon: [255, 250, 205],
  lightblue: [173, 216, 230],
  lightcoral: [240, 128, 128],
  lightcyan: [224, 255, 255],
  lightgoldenrodyellow: [250, 250, 210],
  lightgray: [211, 211, 211],
  lightgreen: [144, 238, 144],
  lightgrey: [211, 211, 211],
  lightpink: [255, 182, 193],
  lightsalmon: [255, 160, 122],
  lightseagreen: [32, 178, 170],
  lightskyblue: [135, 206, 250],
  lightslategray: [119, 136, 153],
  lightslategrey: [119, 136, 153],
  lightsteelblue: [176, 196, 222],
  lightyellow: [255, 255, 224],
  lime: [0, 255, 0],
  limegreen: [50, 205, 50],
  linen: [250, 240, 230],
  magenta: [255, 0, 255],
  maroon: [128, 0, 0],
  mediumaquamarine: [102, 205, 170],
  mediumblue: [0, 0, 205],
  mediumorchid: [186, 85, 211],
  mediumpurple: [147, 112, 219],
  mediumseagreen: [60, 179, 113],
  mediumslateblue: [123, 104, 238],
  mediumspringgreen: [0, 250, 154],
  mediumturquoise: [72, 209, 204],
  mediumvioletred: [199, 21, 133],
  midnightblue: [25, 25, 112],
  mintcream: [245, 255, 250],
  mistyrose: [255, 228, 225],
  moccasin: [255, 228, 181],
  navajowhite: [255, 222, 173],
  navy: [0, 0, 128],
  oldlace: [253, 245, 230],
  olive: [128, 128, 0],
  olivedrab: [107, 142, 35],
  orange: [255, 165, 0],
  orangered: [255, 69, 0],
  orchid: [218, 112, 214],
  palegoldenrod: [238, 232, 170],
  palegreen: [152, 251, 152],
  paleturquoise: [175, 238, 238],
  palevioletred: [219, 112, 147],
  papayawhip: [255, 239, 213],
  peachpuff: [255, 218, 185],
  peru: [205, 133, 63],
  pink: [255, 192, 203],
  plum: [221, 160, 221],
  powderblue: [176, 224, 230],
  purple: [128, 0, 128],
  rebeccapurple: [102, 51, 153],
  red: [255, 0, 0],
  rosybrown: [188, 143, 143],
  royalblue: [65, 105, 225],
  saddlebrown: [139, 69, 19],
  salmon: [250, 128, 114],
  sandybrown: [244, 164, 96],
  seagreen: [46, 139, 87],
  seashell: [255, 245, 238],
  sienna: [160, 82, 45],
  silver: [192, 192, 192],
  skyblue: [135, 206, 235],
  slateblue: [106, 90, 205],
  slategray: [112, 128, 144],
  slategrey: [112, 128, 144],
  snow: [255, 250, 250],
  springgreen: [0, 255, 127],
  steelblue: [70, 130, 180],
  tan: [210, 180, 140],
  teal: [0, 128, 128],
  thistle: [216, 191, 216],
  tomato: [255, 99, 71],
  turquoise: [64, 224, 208],
  violet: [238, 130, 238],
  wheat: [245, 222, 179],
  white: [255, 255, 255],
  whitesmoke: [245, 245, 245],
  yellow: [255, 255, 0],
  yellowgreen: [154, 205, 50],
};

const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const NUMBER = String.raw`[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:%|deg)?`;
const FUNCTIONAL_COLOR = new RegExp(
  String.raw`^(rgba?|hsla?)\(\s*(${NUMBER})(?:(?:\s*[,/]\s*|\s+)(${NUMBER})){2,3}\s*\)$`,
  'i',
);

const isNamedColor = (name: string): boolean =>
  Object.hasOwn(CSS_NAMED_COLORS, name.toLowerCase());

/**
 * A colour that is safe to put into CSS, or `null`: `#rgb`, `#rrggbb`, `#rrggbbaa`, `rgb()/rgba()/hsl()/hsla()` with
 * numeric arguments only, or a CSS named colour. Anything else (`url(`, `var(`, `;`...) is rejected, so a configured
 * value never reaches a style unvalidated.
 */
export const sanitizeCssColor = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const color = value.trim();
  const isValid =
    HEX_COLOR.test(color) ||
    FUNCTIONAL_COLOR.test(color) ||
    isNamedColor(color);
  return isValid ? color : null;
};

export type Rgb = readonly [number, number, number];

const channel = (text: string): number =>
  text.endsWith('%')
    ? (Number.parseFloat(text) / 100) * 255
    : Number.parseFloat(text);

const hslToRgb = (hue: number, saturation: number, lightness: number): Rgb => {
  const a = saturation * Math.min(lightness, 1 - lightness);
  const f = (n: number) => {
    const k = (n + hue / 30) % 12;
    return lightness - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0) * 255, f(8) * 255, f(4) * 255];
};

/** The sRGB channels (0..255) of a colour that `sanitizeCssColor` accepts, or `null` when it is not one. */
export const parseCssColor = (color: string): Rgb | null => {
  if (HEX_COLOR.test(color)) {
    const digits = color.slice(1);
    const full =
      digits.length === 3
        ? [...digits].map((digit) => digit + digit).join('')
        : digits;
    const value = Number.parseInt(full.slice(0, 6), 16);
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  }
  const name = color.toLowerCase();
  if (isNamedColor(name)) return CSS_NAMED_COLORS[name];
  const functional = FUNCTIONAL_COLOR.exec(color);
  if (!functional) return null;
  const [first, second, third] = (
    color.match(new RegExp(NUMBER, 'g')) ?? []
  ).slice(0, 3);
  if (functional[1].toLowerCase().startsWith('rgb')) {
    return [channel(first), channel(second), channel(third)];
  }
  return hslToRgb(
    ((Number.parseFloat(first) % 360) + 360) % 360,
    Number.parseFloat(second) / 100,
    Number.parseFloat(third) / 100,
  );
};

/** WCAG relative luminance (0 black .. 1 white) of an sRGB colour. */
export const getRelativeLuminance = ([r, g, b]: Rgb): number => {
  const [lr, lg, lb] = [r, g, b].map((value) => {
    const c = Math.min(Math.max(value, 0), 255) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
};

/**
 * Text tone for a background colour: `'light'` text at or below the relative-luminance `threshold`, `'dark'` text above
 * it. A colour that cannot be read gives `'dark'`.
 */
export const getReadableTextTone = (
  background: string,
  threshold: number,
): 'dark' | 'light' => {
  const rgb = parseCssColor(background.trim());
  return rgb !== null && getRelativeLuminance(rgb) <= threshold
    ? 'light'
    : 'dark';
};
