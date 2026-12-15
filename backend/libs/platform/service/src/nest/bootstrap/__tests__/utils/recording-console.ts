/** Console that keeps what `ServiceMigrator.command` prints. */
export class RecordingConsole implements Pick<Console, 'log' | 'error'> {
  readonly logged: unknown[] = [];
  readonly errors: unknown[] = [];

  /**
   * Keeps a printed line.
   * @param line What was printed.
   */
  log(line: unknown): void {
    this.logged.push(line);
  }

  /**
   * Keeps a printed failure.
   * @param line What was printed.
   */
  error(line: unknown): void {
    this.errors.push(line);
  }
}
