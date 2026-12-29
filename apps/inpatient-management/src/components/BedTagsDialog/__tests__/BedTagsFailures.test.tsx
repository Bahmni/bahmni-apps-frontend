import { render, screen, within } from '@testing-library/react';
import type {
  BedTag,
  BedTagMap,
  TagUpdateSummary,
} from '../../../types/bedTag';
import { BedTagsFailures } from '../BedTagsFailures';

const tag = (id: number, name: string): BedTag => ({
  id,
  uuid: `tag-${id}`,
  name,
});
const map = (id: number, name: string): BedTagMap => ({
  uuid: `map-${id}`,
  bedTag: tag(id, name),
});

const summary = (overrides: Partial<TagUpdateSummary>): TagUpdateSummary => ({
  outcome: 'failed',
  failures: [],
  hasPermissionDenied: false,
  hasPartialSuccess: false,
  ...overrides,
});

describe('BedTagsFailures', () => {
  it('FR-TAG-012: shows the alert title and one line per failed tag, each by name', () => {
    render(
      <BedTagsFailures
        summary={summary({
          failures: [
            {
              operation: { kind: 'add', tag: tag(1, 'Isolation') },
              messageKey: 'INPATIENT_TAG_ADD_FAILED',
              name: 'Isolation',
            },
            {
              operation: { kind: 'remove', map: map(2, 'Oxygen') },
              messageKey: 'INPATIENT_TAG_REMOVE_FAILED',
              name: 'Oxygen',
            },
          ],
        })}
      />,
    );

    const alert = screen.getByTestId('bed-tags-failures-test-id');
    expect(within(alert).getByText('Tags not updated')).toBeVisible();
    expect(
      within(alert)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Could not add tag Isolation.', 'Could not remove tag Oxygen.']);
    expect(
      within(alert).queryByText(
        'Some changes were saved. Review the errors and try again.',
      ),
    ).not.toBeInTheDocument();
  });

  it('FR-TAG-012: a 403 adds the permission message after the failed tags', () => {
    render(
      <BedTagsFailures
        summary={summary({
          failures: [
            {
              operation: { kind: 'add', tag: tag(1, 'Isolation') },
              messageKey: 'INPATIENT_TAG_ADD_FAILED',
              name: 'Isolation',
            },
          ],
          hasPermissionDenied: true,
        })}
      />,
    );

    expect(
      screen.getAllByRole('listitem').map((item) => item.textContent),
    ).toEqual([
      'Could not add tag Isolation.',
      'You do not have permission to change bed tags.',
    ]);
  });

  it('FR-TAG-012: when some changes were saved it says so', () => {
    render(
      <BedTagsFailures
        summary={summary({
          failures: [
            {
              operation: { kind: 'remove', map: map(2, 'Oxygen') },
              messageKey: 'INPATIENT_TAG_REMOVE_FAILED',
              name: 'Oxygen',
            },
          ],
          hasPartialSuccess: true,
        })}
      />,
    );

    expect(
      screen.getByText(
        'Some changes were saved. Review the errors and try again.',
      ),
    ).toBeVisible();
  });

  it('FR-TAG-012: with no failed tag and no 403 it renders the title only, no empty list', () => {
    render(<BedTagsFailures summary={summary({})} />);

    expect(screen.getByText('Tags not updated')).toBeVisible();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('FR-TAG-012: the failure region is an alert', () => {
    render(<BedTagsFailures summary={summary({})} />);

    expect(screen.getByRole('alert')).toBe(
      screen.getByTestId('bed-tags-failures-test-id'),
    );
  });
});
