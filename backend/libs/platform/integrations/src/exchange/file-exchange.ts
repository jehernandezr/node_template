import type { ExchangeFile } from './exchange-file.ts';

/**
 * The folders a partner and the service trade files through, such as the SFTP server of AWS Transfer Family over S3 or
 * a local directory: the service drops what it sends in an outbox, collects what arrives in an inbox and moves each
 * file it processed to an archive. Paths are relative to the exchange and use `/`.
 */
export abstract class FileExchange {
  /**
   * Writes a file, replacing one at the same path.
   * @param path Path of the file.
   * @param bytes Its content.
   * @throws IntegrationError `PathOutsideRoot` if the path leaves the exchange.
   */
  abstract put(path: string, bytes: Uint8Array): Promise<void>;

  /**
   * The files directly in a folder.
   * @param folder Folder to list.
   * @returns The files, by path.
   */
  abstract list(folder: string): Promise<readonly ExchangeFile[]>;

  /**
   * Reads a file.
   * @param path Path of the file.
   * @returns Its content.
   * @throws IntegrationError `FileNotFound` if there is none.
   */
  abstract get(path: string): Promise<Uint8Array>;

  /**
   * Moves a file, such as from the inbox to the archive once processed.
   * @param from Path it has.
   * @param to Path it takes, replacing a file there.
   * @throws IntegrationError `FileNotFound` if there is none at `from`.
   */
  abstract move(from: string, to: string): Promise<void>;

  /**
   * Deletes a file; deleting a missing one does nothing.
   * @param path Path of the file.
   */
  abstract remove(path: string): Promise<void>;
}
