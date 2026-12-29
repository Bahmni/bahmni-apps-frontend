/** Everything a bed cell shows, derived by the host app from the bed (texts, accessible name, tag colour). */
export interface BedCellView {
  isOccupied: boolean;
  isConflict: boolean;
  bedNumber: string;
  /** Second line of the cell: the identifier, "Occupied" without one, or "Available". */
  statusText: string;
  /** Accessible name and tooltip: status, tags, current-bed and conflict suffixes. */
  accessibleName: string;
  /** Sanitised colour of the bed's tags, `null` for an untagged bed. */
  tagColor: string | null;
  /** The tag colour fills an AVAILABLE bed; an occupied bed keeps its fill and shows a marker. */
  hasTagFill: boolean;
  tone: 'dark' | 'light';
}
