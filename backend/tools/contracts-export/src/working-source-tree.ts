import { join } from 'node:path';
import type { FileSystem } from './file-system.ts';
import { SourceTree } from './source-tree.ts';

/** The `backend/` tree as it is on disk. */
export class WorkingSourceTree extends SourceTree {
  constructor(
    private readonly fileSystem: FileSystem,
    private readonly backendRoot: string,
  ) {
    super();
  }

  override async read(path: string): Promise<string | null> {
    const full = join(this.backendRoot, path);
    return (await this.fileSystem.exists(full))
      ? this.fileSystem.read(full)
      : null;
  }

  override async listDirectories(path: string): Promise<string[]> {
    try {
      return await this.fileSystem.listDirectories(
        join(this.backendRoot, path),
      );
    } catch {
      return [];
    }
  }
}
