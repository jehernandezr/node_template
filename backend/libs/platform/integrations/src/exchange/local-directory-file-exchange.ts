import {
  mkdir,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { IntegrationError } from '../errors/integration-error.ts';
import type { ExchangeFile } from './exchange-file.ts';
import { ExchangePaths } from './exchange-paths.ts';
import { FileExchange } from './file-exchange.ts';

/**
 * `FileExchange` over a local directory: the partner sandbox of local runs and the emulator, where a test or a person
 * plays the partner by dropping and reading files there.
 */
export class LocalDirectoryFileExchange extends FileExchange {
  /** @param root Directory the exchange lives in. */
  constructor(private readonly root: string) {
    super();
  }

  override async put(path: string, bytes: Uint8Array): Promise<void> {
    const target = this.resolve(path);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, bytes);
  }

  override async list(folder: string): Promise<readonly ExchangeFile[]> {
    const prefix = ExchangePaths.prefix(folder);
    const directory = join(this.root, prefix);
    let entries: string[];
    try {
      entries = await readdir(directory);
    } catch (error) {
      if (LocalDirectoryFileExchange.missing(error)) {
        return [];
      }
      throw error;
    }
    const files: ExchangeFile[] = [];
    for (const name of entries.sort()) {
      const info = await stat(join(directory, name));
      if (info.isFile()) {
        files.push({
          path: `${prefix}${name}`,
          size: info.size,
          modifiedAt: info.mtime,
        });
      }
    }
    return files;
  }

  override async get(path: string): Promise<Uint8Array> {
    try {
      return new Uint8Array(await readFile(this.resolve(path)));
    } catch (error) {
      if (LocalDirectoryFileExchange.missing(error)) {
        throw IntegrationError.fileNotFound(path);
      }
      throw error;
    }
  }

  override async move(from: string, to: string): Promise<void> {
    const target = this.resolve(to);
    await mkdir(dirname(target), { recursive: true });
    try {
      await rename(this.resolve(from), target);
    } catch (error) {
      if (LocalDirectoryFileExchange.missing(error)) {
        throw IntegrationError.fileNotFound(from);
      }
      throw error;
    }
  }

  override async remove(path: string): Promise<void> {
    await rm(this.resolve(path), { force: true });
  }

  private resolve(path: string): string {
    return join(this.root, ExchangePaths.normalize(path));
  }

  private static missing(error: unknown): boolean {
    return (error as NodeJS.ErrnoException).code === 'ENOENT';
  }
}
