import { MigrationPhase } from '@platform/persistence';
import type { DestructiveSqlDetector } from './destructive-sql-detector.js';
import type { MigrationSource } from './migration-source.type.js';
import type { MigrationSourceScanner } from './migration-source-scanner.js';

/**
 * Expand and contract for migrations: a destructive statement in `up` is allowed only in a class that declares
 * `readonly phase = MigrationPhase.Contract`, released once no deployed code uses the old shape.
 */
export class MigrationSafetyCheck {
  constructor(
    private readonly scanner: MigrationSourceScanner,
    private readonly detector: DestructiveSqlDetector,
  ) {}

  /**
   * Checks every migration class of the given files.
   * @param sources Migration source files.
   * @returns One line per class that runs a destructive statement outside a contraction; empty when all are safe.
   */
  check(sources: readonly MigrationSource[]): string[] {
    return sources.flatMap((source) =>
      this.scanner
        .scan(source.path, source.text)
        .filter((migration) => migration.phase !== MigrationPhase.Contract)
        .flatMap((migration) => {
          const statements = [
            ...new Set([
              ...migration.upSql.flatMap((sql) => this.detector.find(sql)),
              ...migration.upCalls.flatMap((method) =>
                this.detector.findCall(method),
              ),
            ]),
          ];
          return statements.length === 0
            ? []
            : [
                `${source.path}: ${migration.className} runs ${statements.join(', ')} in up() without readonly phase = MigrationPhase.Contract`,
              ];
        }),
    );
  }
}
