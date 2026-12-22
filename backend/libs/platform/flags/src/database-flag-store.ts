import type { CacheAside } from '@platform/cache';
import { DurationMs } from '@platform/kernel';
import type { FlagRule } from './flag-rule.ts';
import type { FlagRules } from './flag-rules.ts';
import { FlagStore } from './flag-store.ts';

/**
 * Rules kept in the database and read through the shared cache. A write goes to the database and then invalidates
 * the cache, so every instance of the service sees it on its next read; a cache that is down falls back to the database.
 * A stored rule replaces the `FEATURE_FLAGS` default of its flag.
 */
export class DatabaseFlagStore extends FlagStore {
  /** How long a cached copy of the rules lives when nothing invalidates it. */
  static readonly CACHE_TTL_MS = DurationMs.Minute;

  private static readonly NAMESPACE: readonly string[] = ['rules'];

  /**
   * @param durable The durable rules.
   * @param cache The `CacheAside` of the `flags` namespace.
   * @param defaults The rules from `FEATURE_FLAGS`, used for the flags with no stored rule.
   */
  constructor(
    private readonly durable: FlagRules,
    private readonly cache: CacheAside,
    private readonly defaults: readonly FlagRule[] = [],
  ) {
    super();
  }

  override async rules(): Promise<readonly FlagRule[]> {
    const stored = await this.cache.getOrLoad({
      namespace: DatabaseFlagStore.NAMESPACE,
      params: {},
      ttlMs: DatabaseFlagStore.CACHE_TTL_MS,
      load: () => this.durable.all(),
    });
    const named = new Set(stored.map((rule) => rule.flag));
    return [
      ...this.defaults.filter((rule) => !named.has(rule.flag)),
      ...stored,
    ];
  }

  /**
   * Reads the rules an operator stored, without the cache or the defaults.
   * @returns The stored rules, sorted by flag.
   */
  storedRules(): Promise<readonly FlagRule[]> {
    return this.durable.all();
  }

  /**
   * Returns the rules from `FEATURE_FLAGS`, including those a stored rule replaces.
   * @returns The configured rules.
   */
  defaultRules(): readonly FlagRule[] {
    return this.defaults;
  }

  /**
   * Stores the rule of a flag and invalidates the cached rules.
   * @param rule Rule to store.
   */
  async put(rule: FlagRule): Promise<void> {
    await this.durable.put(rule);
    await this.cache.invalidate(DatabaseFlagStore.NAMESPACE);
  }

  /**
   * Deletes the rule of a flag and invalidates the cached rules.
   * @param flag Flag name.
   * @returns `true` when a rule was deleted.
   */
  async remove(flag: string): Promise<boolean> {
    const removed = await this.durable.remove(flag);
    await this.cache.invalidate(DatabaseFlagStore.NAMESPACE);
    return removed;
  }
}
