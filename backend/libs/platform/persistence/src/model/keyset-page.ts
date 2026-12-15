/** A page of rows from newest to oldest by their UUIDv7 id: the rows before `afterId`, at most `limit`. */
export interface KeysetPage {
  /** Id of the last row of the previous page; `null` for the first page. */
  readonly afterId: string | null;
  readonly limit: number;
}
