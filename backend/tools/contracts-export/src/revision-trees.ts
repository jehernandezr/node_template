import type { SourceTree } from './source-tree.js';

/** Opens the `backend/` tree at a revision of the repository. */
export abstract class RevisionTrees {
  /**
   * The tree at a revision.
   * @param revision Branch, tag or commit.
   * @returns The tree.
   * @throws Error when the repository does not know the revision.
   */
  abstract at(revision: string): Promise<SourceTree>;
}
