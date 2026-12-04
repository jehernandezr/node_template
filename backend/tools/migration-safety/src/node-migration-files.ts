import { readdir, readFile } from 'node:fs/promises';
import { join, sep } from 'node:path';
import { MigrationFiles } from './migration-files.js';
import type { MigrationSource } from './migration-source.type.js';

/**
 * `MigrationFiles` over the Node file system: the files of a `migrations` folder, and any other file that declares a
 * class implementing `MigrationInterface`.
 */
export class NodeMigrationFiles extends MigrationFiles {
  private static readonly SKIPPED = new Set([
    'node_modules',
    '__tests__',
    'dist',
    'coverage',
    'test-output',
  ]);
  private static readonly MIGRATIONS = 'migrations';
  private static readonly SOURCE = '.ts';
  private static readonly MIGRATION_CLASS =
    /\bimplements\s+MigrationInterface\b/;

  override async under(roots: readonly string[]): Promise<MigrationSource[]> {
    const paths = (
      await Promise.all(roots.map((root) => this.filesUnder(root)))
    ).flat();
    const sources = await Promise.all(
      paths
        .sort()
        .map(async (path) => ({ path, text: await readFile(path, 'utf8') })),
    );
    return sources.filter(
      ({ path, text }) =>
        path.split(sep).includes(NodeMigrationFiles.MIGRATIONS) ||
        NodeMigrationFiles.MIGRATION_CLASS.test(text),
    );
  }

  private async filesUnder(dir: string): Promise<string[]> {
    const entries = await readdir(dir, { withFileTypes: true });
    const nested = await Promise.all(
      entries
        .filter((entry) => !NodeMigrationFiles.SKIPPED.has(entry.name))
        .map((entry) => {
          const path = join(dir, entry.name);
          if (entry.isDirectory()) return this.filesUnder(path);
          return Promise.resolve(
            entry.isFile() && path.endsWith(NodeMigrationFiles.SOURCE)
              ? [path]
              : [],
          );
        }),
    );
    return nested.flat();
  }
}
