export interface ServerTimeZoneMismatch {
  /** The server's date/time string as the proxy reports it. */
  serverTime: string;
  /** The server's UTC offset in minutes (e.g. 330 for +05:30). */
  serverOffsetMinutes: number;
}
