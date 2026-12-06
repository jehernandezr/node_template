import { MigrationPhase } from '@platform/persistence';
import type { DestructiveSqlDetector } from './destructive-sql-detector.ts';
import type { MigrationSource } from './migration-source.type.ts';
import type { MigrationSourceScanner } from './migration-source-scanner.ts';
import type { ReviewedTightenings } from './reviewed-tightenings.ts';

/**
 * Expand and contract for migrations: a destructive statement, or a tightening of a table that already exists, in
 * `up` is allowed only in a class that declares `readonly phase = MigrationPhase.Contract`, released once no deployed
 * code uses the old shape. The tightenings of a reviewed class are the one exception. In any phase, an index built
 * `CONCURRENTLY IF NOT EXISTS` is rejected: it would keep the invalid index a failed concurrent build leaves behind.
 */
export class MigrationSafetyCheck {
  constructor(
    private readonly scanner: MigrationSourceScanner,
    private readonly detector: DestructiveSqlDetector,
    private readonly reviewed: ReviewedTightenings,
  ) {}

  /**
   * Checks every migration class of the given files.
   * @param sources Migration source files.
   * @returns One line per class that runs a destructive or tightening statement outside a contraction, and one per
   *   class that builds an index `CONCURRENTLY IF NOT EXISTS`; empty when all are safe.
   */
  check(sources: readonly MigrationSource[]): string[] {
    return [...this.phaseViolations(sources), ...this.reusedIndexes(sources)];
  }

  private reusedIndexes(sources: readonly MigrationSource[]): string[] {
    return sources.flatMap((source) =>
      this.scanner
        .scan(source.path, source.text)
        .filter((migration) =>
          migration.upSql.some((sql) =>
            this.detector.reusesConcurrentIndex(sql),
          ),
        )
        .map(
          (migration) =>
            `${source.path}: ${migration.className} builds an index CONCURRENTLY IF NOT EXISTS in up(), which keeps the invalid index of a failed build; drop it with DROP INDEX CONCURRENTLY IF EXISTS first`,
        ),
    );
  }

  private phaseViolations(sources: readonly MigrationSource[]): string[] {
    return sources.flatMap((source) =>
      this.scanner
        .scan(source.path, source.text)
        .filter((migration) => migration.phase !== MigrationPhase.Contract)
        .flatMap((migration) => {
          const created = new Set(
            migration.upSql.flatMap((sql) => this.detector.createdTables(sql)),
          );
          const statements = [
            ...new Set([
              ...migration.upSql.flatMap((sql) =>
                this.detector.find(sql, created),
              ),
              ...migration.upCalls.flatMap((method) =>
                this.detector.findCall(method),
              ),
            ]),
          ].filter(
            (statement) =>
              !this.detector.tightens(statement) ||
              !this.reviewed.accepts(migration.className),
          );
          return statements.length === 0
            ? []
            : [
                `${source.path}: ${migration.className} runs ${statements.join(', ')} in up() without readonly phase = MigrationPhase.Contract`,
              ];
        }),
    );
  }
}
