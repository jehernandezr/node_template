import { execFile } from 'node:child_process';
import { basename } from 'node:path';
import { promisify } from 'node:util';
import { SourceTree } from './source-tree.js';

const run = promisify(execFile);

/** The `backend/` tree at a git revision, read with `git show` and `git ls-tree` from the `backend/` folder. */
export class GitSourceTree extends SourceTree {
  private static readonly TREE = 'tree';

  /**
   * @param backendRoot The `backend/` folder of the repository.
   * @param revision Branch, tag or commit to read.
   */
  constructor(
    private readonly backendRoot: string,
    private readonly revision: string,
  ) {
    super();
  }

  override async read(path: string): Promise<string | null> {
    try {
      const { stdout } = await run(
        'git',
        ['show', `${this.revision}:./${path}`],
        { cwd: this.backendRoot, maxBuffer: 64 * 1024 * 1024 },
      );
      return stdout;
    } catch {
      return null;
    }
  }

  override async listDirectories(path: string): Promise<string[]> {
    const { stdout } = await run(
      'git',
      ['ls-tree', this.revision, `./${path}/`],
      { cwd: this.backendRoot },
    );
    return stdout
      .split('\n')
      .flatMap((line) => {
        const match = /^\d+ (\w+) \w+\t(.+)$/.exec(line);
        return match?.[1] === GitSourceTree.TREE && match[2] !== undefined
          ? [basename(match[2])]
          : [];
      })
      .sort();
  }
}
