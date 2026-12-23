import type { Clock } from '@platform/kernel';
import { IntegrationError } from '../../errors/integration-error.ts';
import type { ExchangeFile } from '../../exchange/exchange-file.ts';
import { ExchangePaths } from '../../exchange/exchange-paths.ts';
import { FileExchange } from '../../exchange/file-exchange.ts';

/** `FileExchange` kept in memory, for the tests of a service that trades files with a partner. */
export class InMemoryFileExchange extends FileExchange {
  private readonly files = new Map<
    string,
    { bytes: Uint8Array; modifiedAt: Date }
  >();

  /** @param clock Clock that stamps each file. */
  constructor(private readonly clock: Clock) {
    super();
  }

  override async put(path: string, bytes: Uint8Array): Promise<void> {
    this.files.set(ExchangePaths.normalize(path), {
      bytes: new Uint8Array(bytes),
      modifiedAt: this.clock.now(),
    });
  }

  override async list(folder: string): Promise<readonly ExchangeFile[]> {
    const prefix = ExchangePaths.prefix(folder);
    return [...this.files.entries()]
      .filter(
        ([path]) =>
          path.startsWith(prefix) && !path.slice(prefix.length).includes('/'),
      )
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([path, file]) => ({
        path,
        size: file.bytes.length,
        modifiedAt: file.modifiedAt,
      }));
  }

  override async get(path: string): Promise<Uint8Array> {
    const file = this.files.get(ExchangePaths.normalize(path));
    if (file === undefined) {
      throw IntegrationError.fileNotFound(path);
    }
    return new Uint8Array(file.bytes);
  }

  override async move(from: string, to: string): Promise<void> {
    const source = ExchangePaths.normalize(from);
    const file = this.files.get(source);
    if (file === undefined) {
      throw IntegrationError.fileNotFound(from);
    }
    this.files.delete(source);
    this.files.set(ExchangePaths.normalize(to), file);
  }

  override async remove(path: string): Promise<void> {
    this.files.delete(ExchangePaths.normalize(path));
  }
}
