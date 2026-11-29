import { readdir, readFile } from 'node:fs/promises';
import { join, sep } from 'node:path';
import { MigrationFiles } from './migration-files.js';
import type { MigrationSource } from './migration-source.type.js';

/** `MigrationFiles` over the Node file system. */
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

  override async under(roots: readonly string[]): Promise<MigrationSource[]> {
    const paths = (
      await Promise.all(roots.map((root) => this.filesUnder(root)))
    ).flat();
    const sources = await Promise.all(
      paths
        .filter((path) =>
          path.split(sep).includes(NodeMigrationFiles.MIGRATIONS),
        )
        .sort()
        .map(async (path) => ({ path, text: await readFile(path, 'utf8') })),
    );
    return sources;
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
