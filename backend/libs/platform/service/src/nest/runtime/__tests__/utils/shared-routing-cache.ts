import { RoutingCache } from '@platform/sharding';

/** A routing cache that stands for one shared across processes, as the Valkey one is; it stores nothing. */
export class SharedRoutingCache extends RoutingCache {
  /**
   * Finds no key.
   * @returns `null`.
   */
  override get(): Promise<string | null> {
    return Promise.resolve(null);
  }

  /**
   * Writes nothing.
   * @returns `false`.
   */
  override setIfNewer(): Promise<boolean> {
    return Promise.resolve(false);
  }

  /** Deletes nothing. */
  override delete(): Promise<void> {
    return Promise.resolve();
  }
}
