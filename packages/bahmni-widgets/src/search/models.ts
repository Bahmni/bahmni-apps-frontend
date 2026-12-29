import { SearchExtensionParam } from '@bahmni/services';

export interface SearchWidgetProps {
  extensionParams?: SearchExtensionParam;
  /** Reports how many rows the widget is showing, or null while unknown. */
  onCountChange?: (count: number | null) => void;
  /** Translated name of the tab the widget is shown in; used as the table's accessible name. */
  label?: string;
}
