import { RoutingCache } from '@platform/sharding';

/** A routing cache that stands for one shared across processes, as the Valkey one is; it stores nothing. */
export class SharedRoutingCache extends RoutingCache {
  /**
   * Finds no key.
   * @returns `undefined`.
   */
  override get(): Promise<string | undefined> {
    return Promise.resolve(undefined);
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
