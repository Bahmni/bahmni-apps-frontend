import { splitBoldSegments as split } from '../boldSegments';

// The offsets are React keys: the tests compare what is shown.
const splitBoldSegments = (text: string) =>
  split(text).map(({ text: shown, bold }) => ({ text: shown, bold }));

describe('splitBoldSegments', () => {
  it('R-38, BM-ADMIT-13: the two visit types of the dialog message become bold segments and the rest plain text', () => {
    expect(
      splitBoldSegments(
        'Current visit type is <b>OPD</b>, Do you want to close it and start a new <b>IPD</b> visit?',
      ),
    ).toEqual([
      { text: 'Current visit type is ', bold: false },
      { text: 'OPD', bold: true },
      { text: ', Do you want to close it and start a new ', bold: false },
      { text: 'IPD', bold: true },
      { text: ' visit?', bold: false },
    ]);
  });

  it('R-38: a text without tags is one plain segment, an unclosed tag stays plain text and markup in a value is never parsed', () => {
    expect(splitBoldSegments('No tags')).toEqual([
      { text: 'No tags', bold: false },
    ]);
    expect(splitBoldSegments('Open <b>never closed')).toEqual([
      { text: 'Open <b>never closed', bold: false },
    ]);
    expect(splitBoldSegments('<b><script>x</script></b>')).toEqual([
      { text: '<script>x</script>', bold: true },
    ]);
  });
});
