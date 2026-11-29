import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { GitSourceTree } from './git-source-tree.js';
import { RevisionTrees } from './revision-trees.js';
import type { SourceTree } from './source-tree.js';

const run = promisify(execFile);

/** `RevisionTrees` over the git repository that holds `backend/`. */
export class GitRevisionTrees extends RevisionTrees {
  /**
   * @param backendRoot The `backend/` folder of the repository.
   */
  constructor(private readonly backendRoot: string) {
    super();
  }

  override async at(revision: string): Promise<SourceTree> {
    try {
      await run(
        'git',
        ['rev-parse', '--verify', '--quiet', `${revision}^{commit}`],
        { cwd: this.backendRoot },
      );
    } catch {
      throw new Error(`git does not know the revision ${revision}`);
    }
    return new GitSourceTree(this.backendRoot, revision);
  }
}
