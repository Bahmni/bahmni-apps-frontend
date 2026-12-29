/** Query parameters of a site SQL handler call; `undefined` values are not sent. */
export type SqlSearchParams = Record<
  string,
  string | number | boolean | undefined
>;
