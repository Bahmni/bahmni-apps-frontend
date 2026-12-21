export interface TextSegment {
  text: string;
  bold: boolean;
  /** Where the segment starts in the source text: a stable React key. */
  offset: number;
}

const BOLD_PAIR = /<b>([\s\S]*?)<\/b>/;
const TAGS_LENGTH = '<b></b>'.length;

/**
 * Splits an already translated string on its `<b>..</b>` pairs so the caller can render text nodes and `<strong>`
 * without `dangerouslySetInnerHTML` (R-38). Anything else, including other markup, stays plain text.
 */
export const splitBoldSegments = (text: string): TextSegment[] => {
  // With one capture group `split` alternates plain text (even index) and the content of a pair (odd index).
  let offset = 0;
  return text.split(BOLD_PAIR).flatMap((part, index) => {
    const bold = index % 2 === 1;
    const segment: TextSegment = { text: part, bold, offset };
    offset += part.length + (bold ? TAGS_LENGTH : 0);
    return part === '' ? [] : [segment];
  });
};
