import type { MigrationPhase } from '@platform/persistence';

/** A migration class as its source declares it. */
export interface ScannedMigration {
  /** How the check names the class in a report; empty for an anonymous class. */
  readonly className: string;
  /** Its `phase` property, or `MigrationPhase.Expand` when it declares none. */
  readonly phase: MigrationPhase;
  /** Text of every string and template literal inside its `up` method; a template substitution reads as `?`. */
  readonly upSql: readonly string[];
}
