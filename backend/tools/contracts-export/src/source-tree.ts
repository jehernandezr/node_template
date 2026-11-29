/** One version of the `backend/` tree, read by paths relative to it: the working tree or a git revision. */
export abstract class SourceTree {
  /**
   * Reads a text file.
   * @param path Path relative to `backend/`.
   * @returns Its content, or `null` when this version has no such file.
   */
  abstract read(path: string): Promise<string | null>;
  /**
   * Names of the direct subdirectories, in alphabetical order.
   * @param path Folder relative to `backend/`.
   * @returns The subdirectory names, empty when this version has no such folder.
   */
  abstract listDirectories(path: string): Promise<string[]>;
}
