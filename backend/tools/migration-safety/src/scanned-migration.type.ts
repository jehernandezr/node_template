import type { MigrationPhase } from '@platform/persistence';

/** A migration class as its source declares it. */
export interface ScannedMigration {
  /** How the check names the class in a report; empty for an anonymous class. */
  readonly className: string;
  /** Its `phase` property, or `MigrationPhase.Expand` when it declares none. */
  readonly phase: MigrationPhase;
  /**
   * Text of every string and template literal its `up` method reaches in the same file: inside `up`, in the
   * constants and functions it names, resolved by scope, and in the members of its class it uses through `this` or
   * the class name. Text built from parts (`+`, `concat`, a template, `join` over an array literal, or a `let` through
   * its assignments) also reads as one text with its constant parts joined; a part that is not constant reads as `?`.
   */
  readonly upSql: readonly string[];
  /**
   * Names of the methods called on an object other than `this` along the same code, such as `dropColumn`, also
   * through element access with a key that is constant.
   */
  readonly upCalls: readonly string[];
}
