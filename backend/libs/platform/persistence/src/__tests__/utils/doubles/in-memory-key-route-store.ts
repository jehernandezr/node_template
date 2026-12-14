import { KeyRouteStore } from '../../../ports/key-route-store.ts';

/** `KeyRouteStore` over a map, which tests read through `routes`. */
export class InMemoryKeyRouteStore extends KeyRouteStore {
  readonly routes = new Map<string, string>();
  finds = 0;

  override find(key: string): Promise<string | null> {
    this.finds += 1;
    return Promise.resolve(this.routes.get(key) ?? null);
  }

  override record(key: string, logicalShard: string): Promise<string> {
    if (!this.routes.has(key)) {
      this.routes.set(key, logicalShard);
    }
    return Promise.resolve(this.routes.get(key) ?? logicalShard);
  }

  override forget(keys: readonly string[]): Promise<void> {
    for (const key of keys) {
      this.routes.delete(key);
    }
    return Promise.resolve();
  }
}
