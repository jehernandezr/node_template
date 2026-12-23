import { IntegrationError } from '../errors/integration-error.ts';

/** Checks and joins the relative paths of a file exchange. Pure utility. */
export class ExchangePaths {
  /**
   * A path without empty, `.` or `..` segments and without a leading `/`.
   * @param path Path to check.
   * @returns The path, its segments joined by `/`.
   * @throws IntegrationError `PathOutsideRoot` if it could leave the exchange.
   */
  static normalize(path: string): string {
    const segments = path.split('/');
    if (
      path.startsWith('/') ||
      path.includes('\\') ||
      segments.some(
        (segment) => segment === '' || segment === '.' || segment === '..',
      )
    ) {
      throw IntegrationError.pathOutsideRoot(path);
    }
    return segments.join('/');
  }

  /**
   * The folder as a prefix of its files: empty for the root, else the folder and a `/`.
   * @param folder Folder, `''` for the root.
   * @returns The prefix.
   * @throws IntegrationError `PathOutsideRoot` if it could leave the exchange.
   */
  static prefix(folder: string): string {
    return folder === '' ? '' : `${ExchangePaths.normalize(folder)}/`;
  }
}
