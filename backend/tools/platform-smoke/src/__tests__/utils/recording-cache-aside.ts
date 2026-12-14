import { CacheAside, type GetOrLoadOptions } from '@platform/cache';
import { AsideHarness } from '@platform/cache/test-utils';

/**
 * Test `CacheAside`: stores the invalidated keys and answers reads with a direct load, without versions or TTL.
 * Enough to check what the use case invalidates and what the adapter reads.
 */
export class RecordingCacheAside extends CacheAside {
  readonly invalidated: (readonly string[])[] = [];

  constructor(parts = new AsideHarness()) {
    super(parts.cache, parts.keyspace, parts.options, parts.collaborators);
  }

  override getOrLoad<T>(options: GetOrLoadOptions<T>): Promise<T> {
    return options.load();
  }

  override invalidate(namespace: readonly string[]): Promise<void> {
    this.invalidated.push(namespace);
    return Promise.resolve();
  }
}
