import { DismissibleTag } from '@carbon/react';
import classNames from 'classnames';
import React, { useEffect, useId, useRef, useState } from 'react';
import { Button } from '../../atoms/button';
import { TextInput } from '../../atoms/textInput';
import styles from './styles/TagPicker.module.scss';

export interface TagPickerItem {
  /** Unique within the picker; passed to `onAdd` and `onRemove`. */
  id: string;
  /** Already translated or data text of the tag. */
  label: string;
}

/** Every text of the picker; all of it arrives already translated (the picker does not translate). */
export interface TagPickerLabels {
  availableGroup: string;
  selectedGroup: string;
  /** Only needed when the type-ahead is shown. */
  inputPlaceholder?: string;
  /** Accessible name of the type-ahead input; only needed when it is shown. */
  inputLabel?: string;
  noMatches?: string;
  removeLabel: (label: string) => string;
}

export interface TagPickerProps {
  /** One button per item, in the order given; disabled when the item is in `selected`. */
  quickItems: TagPickerItem[];
  /** The chips, in the order given. */
  selected: TagPickerItem[];
  /** Already filtered by the caller (long enough query, unselected tags only). */
  suggestions: TagPickerItem[];
  /** The caller's minimum query length, used only to decide when to show `labels.noMatches`. */
  minQueryLength: number;
  labels: TagPickerLabels;
  /** Disables the buttons, the chips' remove controls and the input (an update is running). */
  disabled?: boolean;
  /** Disables only the type-ahead input (for example when there is nothing to pick); chips can still be removed. */
  inputDisabled?: boolean;
  /** Id of the input. */
  inputId?: string;
  /** Moves focus to the input (or, with `hideInput`, to the first quick button) when the picker mounts. */
  autoFocus?: boolean;
  /** Hides the type-ahead input and its listbox: only the quick buttons and the chips remain (2026-12-22 decision). */
  hideInput?: boolean;
  onQueryChange: (query: string) => void;
  /** A quick button, a suggestion click, or Enter on the highlighted suggestion. */
  onAdd: (id: string) => void;
  /** A chip's remove control, or Backspace on an empty input (the last chip). */
  onRemove: (id: string) => void;
  testId?: string;
  className?: string;
}

/**
 * Quick buttons, removable chips and a type-ahead to pick items from a list (the legacy tag dialog semantics): the
 * first suggestion is highlighted by default, Enter adds the highlighted one, text that matches nothing adds nothing,
 * and any uncommitted text is cleared when focus leaves the input. Only a suggestion or a button can add an item.
 */
export const TagPicker: React.FC<TagPickerProps> = ({
  quickItems,
  selected,
  suggestions,
  minQueryLength,
  labels,
  disabled = false,
  inputId,
  autoFocus = false,
  inputDisabled = false,
  hideInput = false,
  onQueryChange,
  onAdd,
  onRemove,
  testId,
  className,
}) => {
  const uid = useId();
  const listboxId = `${uid}-listbox`;
  const availableId = `${uid}-available`;
  const selectedId = `${uid}-selected`;
  const [query, setQuery] = useState('');
  const [highlight, setHighlight] = useState(0);
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const firstQuickRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!autoFocus) return;
    if (hideInput) firstQuickRef.current?.focus();
    else inputRef.current?.focus();
  }, [autoFocus, hideInput]);

  const selectedIds = new Set(selected.map((item) => item.id));
  const isOpen =
    isFocused &&
    !disabled &&
    query.length >= minQueryLength &&
    suggestions.length > 0;
  const activeIndex = Math.min(highlight, Math.max(suggestions.length - 1, 0));
  const activeOptionId = isOpen ? `${uid}-option-${activeIndex}` : undefined;

  const changeQuery = (value: string) => {
    setQuery(value);
    setHighlight(0);
    onQueryChange(value);
  };

  const commit = (item: TagPickerItem) => {
    changeQuery('');
    onAdd(item.id);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (isOpen) commit(suggestions[activeIndex]);
    } else if (event.key === 'ArrowDown' && isOpen) {
      event.preventDefault();
      setHighlight((activeIndex + 1) % suggestions.length);
    } else if (event.key === 'ArrowUp' && isOpen) {
      event.preventDefault();
      setHighlight((activeIndex - 1 + suggestions.length) % suggestions.length);
    } else if (
      event.key === 'Backspace' &&
      query === '' &&
      selected.length > 0
    ) {
      onRemove(selected[selected.length - 1].id);
    }
  };

  return (
    <div className={classNames(styles.picker, className)} data-testid={testId}>
      {quickItems.length > 0 && (
        <>
          <p className={styles.groupLabel} id={availableId}>
            {labels.availableGroup}
          </p>
          <div
            role="group"
            aria-labelledby={availableId}
            className={styles.quick}
          >
            {quickItems.map((item, index) => (
              <Button
                key={item.id}
                ref={index === 0 ? firstQuickRef : undefined}
                kind="tertiary"
                size="lg"
                className={styles.quickButton}
                disabled={disabled || selectedIds.has(item.id)}
                onClick={() => onAdd(item.id)}
              >
                {item.label}
              </Button>
            ))}
          </div>
        </>
      )}
      <p className={styles.groupLabel} id={selectedId}>
        {labels.selectedGroup}
      </p>
      <div
        role="group"
        aria-labelledby={selectedId}
        aria-live="polite"
        className={styles.chips}
      >
        {selected.map((item) => (
          <DismissibleTag
            key={item.id}
            className={styles.chip}
            type="gray"
            size="lg"
            text={item.label}
            title={labels.removeLabel(item.label)}
            dismissTooltipLabel={labels.removeLabel(item.label)}
            disabled={disabled}
            onClose={() => onRemove(item.id)}
          />
        ))}
      </div>
      {!hideInput && (
        <>
          <TextInput
            ref={inputRef}
            id={inputId ?? `${uid}-input`}
            labelText={labels.inputLabel}
            hideLabel
            placeholder={labels.inputPlaceholder}
            autoComplete="off"
            disabled={disabled || inputDisabled}
            value={query}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={isOpen}
            aria-controls={listboxId}
            aria-activedescendant={activeOptionId}
            onChange={(event) => changeQuery(event.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => setIsFocused(true)}
            onBlur={() => {
              setIsFocused(false);
              if (query !== '') changeQuery('');
            }}
          />
          <ul
            id={listboxId}
            role="listbox"
            aria-label={labels.inputLabel}
            className={styles.listbox}
            hidden={!isOpen}
          >
            {isOpen &&
              suggestions.map((item, index) => (
                <li
                  key={item.id}
                  id={`${uid}-option-${index}`}
                  role="option"
                  aria-selected={index === activeIndex}
                  tabIndex={-1}
                  className={styles.option}
                  // mousedown, not click: the input keeps focus, so its blur never clears the text before the choice.
                  onMouseDown={(event) => {
                    event.preventDefault();
                    commit(item);
                  }}
                >
                  {item.label}
                </li>
              ))}
          </ul>
          {!disabled &&
            query.length >= minQueryLength &&
            suggestions.length === 0 && (
              <p className={styles.noMatches} role="status">
                {labels.noMatches}
              </p>
            )}
        </>
      )}
    </div>
  );
};
