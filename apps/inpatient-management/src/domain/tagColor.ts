import { TEXT_TONE_LUMINANCE_THRESHOLD } from '../constants/bed';
import { DEFAULT_BED_TAG_COLOR } from '../constants/data';
import type { ColorForTag } from '../providers/inpatientConfig/models';
import type { BedTagMap } from '../types/bedTag';
import { CSS_NAMED_COLORS } from './cssColors';

const MULTI_TAG_KEY = 'MULTITAG_KEY';
const MULTI_TAG_LABEL = 'MultiTag';
const MULTI_TAG_MIN_TAGS = 2;

/**
 * Colour of a bed by its tags (legacy rule, FR-DATA-008): none for an untagged bed; the MultiTag entry for
 * two or more tags; the entry whose English name equals the tag name for one tag (the last match wins, as
 * the legacy loop overwrote); the default colour otherwise. `translateEn` resolves a key in the ENGLISH
 * bundle whatever the UI language (DEF-DATA-23). Pure: nothing is written to the tags.
 */
export const resolveBedTagColor = (
  bedTagMaps: BedTagMap[],
  colorForTags: ColorForTag[],
  translateEn: (key: string) => string,
): string | undefined => {
  if (bedTagMaps.length === 0) return undefined;
  let color: string | undefined;
  colorForTags.forEach((entry) => {
    const isMatch =
      bedTagMaps.length >= MULTI_TAG_MIN_TAGS
        ? entry.name === MULTI_TAG_KEY ||
          translateEn(entry.name) === MULTI_TAG_LABEL
        : translateEn(entry.name) === bedTagMaps[0].bedTag.name;
    if (isMatch) color = entry.color;
  });
  return color ?? DEFAULT_BED_TAG_COLOR;
};

const tagNameCollator = new Intl.Collator('en', { sensitivity: 'base' });

/** Tag maps sorted by tag name, then id, for display: the server returns an unordered Set (FR-DATA-009). */
export const sortTagMapsByName = (bedTagMaps: BedTagMap[]): BedTagMap[] =>
  [...bedTagMaps].sort(
    (a, b) =>
      tagNameCollator.compare(a.bedTag.name, b.bedTag.name) ||
      a.bedTag.id - b.bedTag.id,
  );

const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const NUMBER = String.raw`[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:%|deg)?`;
const FUNCTIONAL_COLOR = new RegExp(
  String.raw`^(rgba?|hsla?)\(\s*(${NUMBER})(?:(?:\s*[,/]\s*|\s+)(${NUMBER})){2,3}\s*\)$`,
  'i',
);

/**
 * A configured tag colour that is safe to put into CSS, or `null` (FR-BED-020, R-38): `#rgb`, `#rrggbb`, `#rrggbbaa`,
 * `rgb()/rgba()/hsl()/hsla()` with numeric arguments only, or a CSS named colour. Anything else (`url(`, `var(`, `;`...)
 * is rejected, so a config value never reaches a style unvalidated.
 */
export const sanitizeCssColor = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const color = value.trim();
  const isValid =
    HEX_COLOR.test(color) ||
    FUNCTIONAL_COLOR.test(color) ||
    Object.prototype.hasOwnProperty.call(CSS_NAMED_COLORS, color.toLowerCase());
  return isValid ? color : null;
};

type Rgb = readonly [number, number, number];

const channel = (text: string): number =>
  text.endsWith('%') ? (parseFloat(text) / 100) * 255 : parseFloat(text);

const hslToRgb = (hue: number, saturation: number, lightness: number): Rgb => {
  const a = saturation * Math.min(lightness, 1 - lightness);
  const f = (n: number) => {
    const k = (n + hue / 30) % 12;
    return lightness - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0) * 255, f(8) * 255, f(4) * 255];
};

const parseColor = (color: string): Rgb | null => {
  if (HEX_COLOR.test(color)) {
    const digits = color.slice(1);
    const full =
      digits.length === 3
        ? [...digits].map((digit) => digit + digit).join('')
        : digits;
    const value = parseInt(full.slice(0, 6), 16);
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  }
  const name = color.toLowerCase();
  if (Object.prototype.hasOwnProperty.call(CSS_NAMED_COLORS, name))
    return CSS_NAMED_COLORS[name];
  const functional = FUNCTIONAL_COLOR.exec(color);
  if (!functional) return null;
  const [first, second, third] = (
    color.match(new RegExp(NUMBER, 'g')) ?? []
  ).slice(0, 3);
  if (functional[1].toLowerCase().startsWith('rgb')) {
    return [channel(first), channel(second), channel(third)];
  }
  return hslToRgb(
    ((parseFloat(first) % 360) + 360) % 360,
    parseFloat(second) / 100,
    parseFloat(third) / 100,
  );
};

/** WCAG relative luminance (0 black .. 1 white) of an sRGB colour. */
const relativeLuminance = ([r, g, b]: Rgb): number => {
  const [lr, lg, lb] = [r, g, b].map((value) => {
    const c = Math.min(Math.max(value, 0), 255) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
};

/**
 * Text tone for a tag background (FR-BED-003, DEF-BED-08): dark text above the luminance threshold, light below;
 * an unreadable colour gives dark text (the legacy white text was unreadable on light colours).
 */
export const getTagTextTone = (background: string): 'dark' | 'light' => {
  const rgb = parseColor(background.trim());
  return rgb !== null && relativeLuminance(rgb) <= TEXT_TONE_LUMINANCE_THRESHOLD
    ? 'light'
    : 'dark';
};
