import type { MigrationSource } from './migration-source.type.js';

/** Where the migration source files come from, so the check can be tested without the disk. */
export abstract class MigrationFiles {
  /**
   * The TypeScript files inside a `migrations` folder under the given roots, and any other that declares a migration
   * class, without tests.
   * @param roots Folders to search.
   * @returns Each file with its text, sorted by path.
   */
  abstract under(roots: readonly string[]): Promise<MigrationSource[]>;
}
