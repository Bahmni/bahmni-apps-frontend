export interface ServerTimeZoneMismatch {
  /** The server's date/time string as the proxy reports it. */
  serverTime: string;
  /** The browser's local date/time and time zone name. */
  browserTime: string;
}
