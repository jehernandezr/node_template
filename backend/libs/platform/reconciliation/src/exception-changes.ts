/** What recording a run changed: exceptions opened for new unmatched movements and closed for those now matched. */
export interface ExceptionChanges {
  readonly opened: number;
  readonly closed: number;
}
