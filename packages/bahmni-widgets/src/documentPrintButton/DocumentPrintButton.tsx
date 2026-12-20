import {
  Button,
  ComboButton,
  IconButton,
  InlineLoading,
  MenuItem,
  OverflowMenu,
  OverflowMenuItem,
  Printer,
} from '@bahmni/design-system';
import {
  getUserLoginLocation,
  useTranslation,
  type UserLocation,
} from '@bahmni/services';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useActivePractitioner } from '../activePractitioner';
import { isTypingInField } from '../utils/keyboardUtils';
import type { CategoryPicker, PrintOption } from './categoryPickers/types';
import { CategorySelectionModal } from './CategorySelectionModal';
import { getHandlerFor, printTemplate } from './printOptionHandlers';

export type { PrintOption };

const shortcutHint = (shortcutKey?: string): string =>
  shortcutKey ? ` (${shortcutKey.toUpperCase()})` : '';

interface DocumentPrintButtonProps {
  printOptions?: PrintOption[];
  renderContext: Record<string, string>;
  renderData?: Record<string, unknown>;
  getRenderData?: (templateId: string) => Promise<Record<string, unknown>>;
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  'data-testid'?: string;
  iconOnly?: boolean;
  iconLabel?: string;
}

export const DocumentPrintButton = ({
  printOptions,
  renderContext,
  renderData,
  getRenderData,
  size,
  disabled,
  'data-testid': dataTestId,
  iconOnly,
  iconLabel,
}: DocumentPrintButtonProps) => {
  const { t } = useTranslation();
  const [isPrinting, setIsPrinting] = useState(false);
  const [activePicker, setActivePicker] = useState<{
    picker: CategoryPicker<unknown>;
    option: PrintOption;
  } | null>(null);

  const { practitioner } = useActivePractitioner();
  const [userLocation] = useState<UserLocation | null>(() => {
    try {
      return getUserLoginLocation();
    } catch {
      return null;
    }
  });

  const items = useMemo(() => printOptions ?? [], [printOptions]);

  const enrichedContext: Record<string, string> = useMemo(
    () => ({
      ...renderContext,
      ...(practitioner?.uuid && { providerUuid: practitioner.uuid }),
      ...(userLocation?.uuid && { locationUuid: userLocation.uuid }),
    }),
    [renderContext, practitioner?.uuid, userLocation?.uuid],
  );

  const handleTrigger = useCallback(
    (option: PrintOption) => {
      getHandlerFor(option).trigger(option, {
        renderContext: enrichedContext,
        renderData,
        getRenderData,
        setIsPrinting,
        openPicker: (picker, selectedOption) =>
          setActivePicker({ picker, option: selectedOption }),
      });
    },
    [enrichedContext, renderData, getRenderData],
  );

  const isTriggeringRef = useRef(false);

  useEffect(() => {
    if (!isPrinting && !activePicker) {
      isTriggeringRef.current = false;
    }
  }, [isPrinting, activePicker]);

  const handlePickerSelect = (item: unknown) => {
    if (!activePicker) return;
    const { picker, option } = activePicker;
    const { context, data } = picker.resolveSelection(item, enrichedContext);
    setActivePicker(null);
    void printTemplate(
      option,
      context,
      { renderData, getRenderData, setIsPrinting },
      data,
    );
  };

  useEffect(() => {
    if (disabled || isPrinting || activePicker || items.length === 0) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;

      if (isTypingInField(document.activeElement)) return;

      const key = e.key.toLowerCase();
      const match = items.find(
        (o) =>
          o.shortcutKey?.length === 1 && o.shortcutKey.toLowerCase() === key,
      );
      if (match) {
        if (isTriggeringRef.current) return;
        isTriggeringRef.current = true;
        e.preventDefault();
        handleTrigger(match);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [items, disabled, isPrinting, activePicker, handleTrigger]);

  if (items.length === 0) return null;

  if (isPrinting) {
    const descriptionText = t('PRINT_MODAL_PREPARING_DOCUMENT');
    return iconOnly ? (
      <InlineLoading iconDescription={descriptionText} />
    ) : (
      <InlineLoading description={descriptionText} />
    );
  }

  const printButton = iconOnly ? (
    items.length === 1 ? (
      <IconButton
        label={
          (t(items[0].translationKey) ?? iconLabel) +
          shortcutHint(items[0].shortcutKey)
        }
        kind="ghost"
        size={size ?? 'md'}
        disabled={disabled}
        testId={dataTestId}
        autoAlign
        onClick={() => handleTrigger(items[0])}
      >
        <Printer />
      </IconButton>
    ) : (
      <OverflowMenu
        renderIcon={Printer}
        iconDescription={iconLabel}
        size={size ?? 'md'}
        disabled={disabled}
        testId={dataTestId}
        autoAlign
        flipped
      >
        {items.map((item) => (
          <OverflowMenuItem
            key={item.templateId}
            itemText={t(item.translationKey) + shortcutHint(item.shortcutKey)}
            onClick={() => handleTrigger(item)}
          />
        ))}
      </OverflowMenu>
    )
  ) : items.length === 1 ? (
    <div>
      <Button
        size={size}
        disabled={disabled}
        data-testid={dataTestId}
        onClick={() => handleTrigger(items[0])}
      >
        {t(items[0].translationKey)}
        {shortcutHint(items[0].shortcutKey)}
      </Button>
    </div>
  ) : (
    <ComboButton
      label={t(items[0].translationKey) + shortcutHint(items[0].shortcutKey)}
      onClick={() => handleTrigger(items[0])}
      size={size ?? 'lg'}
      disabled={disabled}
      data-testid={dataTestId}
    >
      {items.slice(1).map((item) => (
        <MenuItem
          key={item.templateId}
          label={t(item.translationKey)}
          shortcut={item.shortcutKey?.toUpperCase()}
          onClick={() => handleTrigger(item)}
        />
      ))}
    </ComboButton>
  );

  return (
    <>
      {printButton}
      {activePicker && (
        <CategorySelectionModal
          open
          picker={activePicker.picker}
          context={enrichedContext}
          onSelect={handlePickerSelect}
          onCancel={() => setActivePicker(null)}
        />
      )}
    </>
  );
};
