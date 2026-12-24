import { render, screen } from '@testing-library/react';
import { BedDetailRow } from '../BedDetailRow';

const renderRow = (ui: React.ReactNode) =>
  render(<dl data-testid="rows">{ui}</dl>);

describe('BedDetailRow', () => {
  it('BM-BED-23: is one label and value pair of a description list (dt and dd in a div)', () => {
    renderRow(<BedDetailRow label="Department:">General Ward</BedDetailRow>);

    const term = screen.getByRole('term');
    const definition = screen.getByRole('definition');
    expect(term).toHaveTextContent('Department:');
    expect(definition).toHaveTextContent('General Ward');
    expect(term.parentElement).toBe(definition.parentElement);
    expect(term.parentElement?.tagName).toBe('DIV');
  });

  it('BM-BED-24: without a value the label still renders and the value is empty', () => {
    renderRow(<BedDetailRow label="Room / Bed#:" />);

    expect(screen.getByRole('term')).toHaveTextContent('Room / Bed#:');
    expect(screen.getByRole('definition')).toBeEmptyDOMElement();
  });

  it('keeps the value as rich content, not just text (chips, buttons)', () => {
    renderRow(
      <BedDetailRow label="Tags:">
        <button type="button">Edit</button>
      </BedDetailRow>,
    );

    expect(screen.getByRole('definition')).toContainElement(
      screen.getByRole('button', { name: 'Edit' }),
    );
  });

  it('adds the row-specific class next to its own', () => {
    renderRow(
      <BedDetailRow label="Tags:" className="tags-row">
        x
      </BedDetailRow>,
    );

    expect(screen.getByRole('term').parentElement).toHaveClass('tags-row');
  });
});
