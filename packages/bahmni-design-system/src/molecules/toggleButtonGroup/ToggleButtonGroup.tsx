import classNames from 'classnames';
import React, { ReactNode } from 'react';
import { Button } from '../../atoms/button';
import styles from './styles/ToggleButtonGroup.module.scss';

export interface ToggleButtonGroupItem {
  /** Unique id of the item; passed to `onSelect`. */
  id: string;
  /** Visible content of the button (text or a tile). */
  label: ReactNode;
  /** Accessible name when the visible content alone is not enough. */
  ariaLabel?: string;
  /** Test identifier of the button. */
  testId?: string;
}

export interface ToggleButtonGroupProps {
  /** One button per item, in the order given. */
  items: ToggleButtonGroupItem[];
  /** Id of the pressed item, or `null` when none is pressed. */
  selectedId: string | null;
  /** Called with the id of the clicked item. */
  onSelect: (id: string) => void;
  /** Accessible name of the group (already translated). */
  ariaLabel: string;
  /** `wrap` (default) wraps the buttons onto several lines; `scroll` scrolls them inside the group below 1024 px and wraps from there. */
  layout?: 'wrap' | 'scroll';
  id?: string;
  testId?: string;
  className?: string;
  itemClassName?: string;
}

/**
 * A group of toggle buttons where the pressed one is the selection (`aria-pressed`, primary kind);
 * the others are tertiary. All text arrives as props.
 */
export const ToggleButtonGroup: React.FC<ToggleButtonGroupProps> = ({
  items,
  selectedId,
  onSelect,
  ariaLabel,
  layout = 'wrap',
  id,
  testId,
  className,
  itemClassName,
}) => (
  <div
    id={id}
    role="group"
    aria-label={ariaLabel}
    className={classNames(
      styles.group,
      { [styles.scroll]: layout === 'scroll' },
      className,
    )}
    data-testid={testId}
  >
    {items.map((item) => {
      const isSelected = item.id === selectedId;
      return (
        <Button
          key={item.id}
          kind={isSelected ? 'primary' : 'tertiary'}
          aria-pressed={isSelected}
          aria-label={item.ariaLabel}
          className={classNames(styles.item, itemClassName)}
          testId={item.testId}
          onClick={() => onSelect(item.id)}
        >
          {item.label}
        </Button>
      );
    })}
  </div>
);

export default ToggleButtonGroup;
