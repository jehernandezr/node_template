import type { MigrationPhase } from '@platform/persistence';

/** A migration class as its source declares it. */
export interface ScannedMigration {
  /** How the check names the class in a report; empty for an anonymous class. */
  readonly className: string;
  /** Its `phase` property, or `MigrationPhase.Expand` when it declares none. */
  readonly phase: MigrationPhase;
  /**
   * Text of every string and template literal its `up` method reaches in the same file: inside `up`, in the
   * constants and functions of the file it names and in the members of its class it uses through `this` or the
   * class name. A template substitution reads as `?`.
   */
  readonly upSql: readonly string[];
  /** Names of the methods called on an object other than `this` along the same code, such as `dropColumn`. */
  readonly upCalls: readonly string[];
}
