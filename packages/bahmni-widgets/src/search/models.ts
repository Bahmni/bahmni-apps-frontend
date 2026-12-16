import { SearchExtensionParam } from '@bahmni/services';

export interface SearchWidgetProps {
  extensionParams?: SearchExtensionParam;
  /** Reports how many rows the widget is showing, or null while unknown. */
  onCountChange?: (count: number | null) => void;
}
