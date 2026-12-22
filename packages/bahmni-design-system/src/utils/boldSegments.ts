export interface TextSegment {
  text: string;
  bold: boolean;
  /** Where the segment starts in the source text: a stable React key. */
  offset: number;
}

const OPEN_TAG = '<b>';
const CLOSE_TAG = '</b>';

/**
 * Splits an already translated string on its `<b>..</b>` pairs so the caller can render text nodes and `<strong>`
 * without `dangerouslySetInnerHTML` (R-38). Anything else, including other markup, stays plain text.
 *
 * Scanned with `indexOf` rather than a `<b>(.*?)</b>` regular expression: the regex was quadratic on strings with many
 * unclosed `<b>` openings, and this returns the same segments. A `<b>` segment's `offset` is where its opening tag
 * starts, a plain segment's is where its text starts.
 */
export const splitBoldSegments = (text: string): TextSegment[] => {
  const segments: TextSegment[] = [];
  let cursor = 0;
  let searchFrom = 0;

  for (;;) {
    const open = text.indexOf(OPEN_TAG, searchFrom);
    if (open === -1) {
      break;
    }
    const close = text.indexOf(CLOSE_TAG, open + OPEN_TAG.length);
    if (close === -1) {
      break;
    }

    if (open > cursor) {
      segments.push({
        text: text.slice(cursor, open),
        bold: false,
        offset: cursor,
      });
    }
    if (close > open + OPEN_TAG.length) {
      segments.push({
        text: text.slice(open + OPEN_TAG.length, close),
        bold: true,
        offset: open,
      });
    }
    cursor = close + CLOSE_TAG.length;
    searchFrom = cursor;
  }

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), bold: false, offset: cursor });
  }
  return segments;
};
