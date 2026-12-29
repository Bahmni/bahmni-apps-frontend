import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { AdmitNotes } from '../AdmitNotes';

const renderNotes = (
  overrides: Partial<ComponentProps<typeof AdmitNotes>> = {},
) => {
  const props: ComponentProps<typeof AdmitNotes> = {
    noteState: 'ready',
    conceptName: 'Adt Notes',
    noteText: 'abc',
    disabled: false,
    onNoteChange: jest.fn(),
    ...overrides,
  };
  const view = render(<AdmitNotes {...props} />);
  return { ...view, props };
};

describe('AdmitNotes', () => {
  it('FR-ADMIT-011: with no configured concept (absent) it renders nothing', () => {
    const { container } = renderNotes({ noteState: 'absent' });

    expect(container).toBeEmptyDOMElement();
  });

  it('FR-ADMIT-011: while the concept loads it shows a skeleton and no text box', () => {
    renderNotes({ noteState: 'loading' });

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('FR-ADMIT-011: when the concept cannot be read it says so in a status line and offers no text box', () => {
    renderNotes({ noteState: 'unavailable' });

    expect(screen.getByRole('status')).toHaveTextContent(
      'ADT notes are unavailable.',
    );
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('FR-ADMIT-011, FR-ADMIT-031: when ready it is a text box labelled by the concept name that shows the draft and reports each change', async () => {
    const { props } = renderNotes();

    const box = screen.getByRole('textbox', { name: 'Adt Notes' });
    expect(box).toHaveValue('abc');
    expect(box).toBeEnabled();

    await userEvent.type(box, 'd');

    expect(props.onNoteChange).toHaveBeenCalledWith('abcd');
  });

  it('while the admission is pending the text box is disabled', () => {
    renderNotes({ disabled: true });

    expect(screen.getByRole('textbox', { name: 'Adt Notes' })).toBeDisabled();
  });
});
