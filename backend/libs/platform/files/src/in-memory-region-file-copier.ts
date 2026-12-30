import { InvalidFileRequestError } from './errors/invalid-file-request.error.ts';
import type { InMemoryFileStorage } from './in-memory-file-storage.ts';
import { RegionFileCopier } from './region-file-copier.ts';

/** `RegionFileCopier` between in-memory storages, one per region code, for `local` and tests. */
export class InMemoryRegionFileCopier extends RegionFileCopier {
  constructor(
    private readonly region: string,
    private readonly storages: ReadonlyMap<string, InMemoryFileStorage>,
  ) {
    super();
  }

  override async copy(prefix: string, targetRegion: string): Promise<number> {
    const source = this.storageOf(this.region);
    const target = this.storageOf(targetRegion);
    let copied = 0;
    for (const key of source.keys(RegionFileCopier.prefix(prefix))) {
      const stored = await source.get(key);
      if (
        stored === null ||
        (await target.head(key))?.size === stored.head.size
      ) {
        continue;
      }
      const chunks: Uint8Array[] = [];
      for await (const chunk of stored.body) {
        chunks.push(chunk as Uint8Array);
      }
      await target.put(
        key,
        Buffer.concat(chunks),
        stored.head.contentType,
        stored.head.sha256,
      );
      copied += 1;
    }
    return copied;
  }

  override async remove(
    prefix: string,
    region: string | null,
    keep: ReadonlySet<string> = new Set(),
  ): Promise<number> {
    const storage = this.storageOf(region ?? this.region);
    const keys = storage
      .keys(RegionFileCopier.prefix(prefix))
      .filter((key) => !keep.has(key));
    for (const key of keys) {
      await storage.delete(key);
    }
    return keys.length;
  }

  private storageOf(region: string): InMemoryFileStorage {
    const storage = this.storages.get(region);
    if (storage === undefined) {
      throw new InvalidFileRequestError(
        `no file storage is known for region ${region}`,
      );
    }
    return storage;
  }
}
