import { isTypingInField } from '../keyboardUtils';

describe('isTypingInField', () => {
  it('returns true for an input element', () => {
    expect(isTypingInField(document.createElement('input'))).toBe(true);
  });

  it('returns true for a textarea element', () => {
    expect(isTypingInField(document.createElement('textarea'))).toBe(true);
  });

  it('returns true for a select element', () => {
    expect(isTypingInField(document.createElement('select'))).toBe(true);
  });

  it('returns true for a contentEditable element', () => {
    const div = document.createElement('div');
    Object.defineProperty(div, 'isContentEditable', { value: true });
    expect(isTypingInField(div)).toBe(true);
  });

  it('returns false for a plain element', () => {
    expect(isTypingInField(document.createElement('div'))).toBe(false);
  });

  it('returns false for null', () => {
    expect(isTypingInField(null)).toBe(false);
  });
});
