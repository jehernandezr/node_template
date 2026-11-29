/** A migration source file and its text. */
export interface MigrationSource {
  /** Path of the file, as the check reports it. */
  readonly path: string;
  /** Its TypeScript text. */
  readonly text: string;
}
