import type { Clock } from '@platform/kernel';
import { AuthenticationError } from '../errors/authentication.error.ts';
import type { AuthStateReader } from '../state/auth-state-reader.ts';
import { TtlLruCache } from '../state/ttl-lru-cache.ts';
import type { AccessGrant } from './access-grant.ts';
import type { AccessGrantSource } from './access-grant-source.ts';
import { AccessResolver } from './access-resolver.ts';
import type { CachedAccessOptions } from './cached-access-options.ts';

/**
 * Reads the grant from the shared copy `auth:access:{tid}:{uid}` and, if it is missing or
 * Valkey does not respond, from `AccessGrantSource`. Keeps what it read in memory for
 * `options.ttlMs`.
 */
export class CachedAccessResolver extends AccessResolver {
  private readonly grants: TtlLruCache<AccessGrant>;

  constructor(
    private readonly state: AuthStateReader,
    private readonly source: AccessGrantSource,
    private readonly clock: Clock,
    private readonly options: CachedAccessOptions,
  ) {
    super();
    this.grants = new TtlLruCache(options.maxEntries);
  }

  /**
   * The Valkey copy is optional: if it does not respond or does not have the grant, it falls through to the source.
   */
  override async resolve(
    tenantId: string,
    userId: string,
  ): Promise<AccessGrant> {
    const nowMs = this.clock.now().getTime();
    const key = `${tenantId}:${userId}`;
    const entry = this.grants.get(key);
    if (
      entry !== undefined &&
      this.grants.isFresh(entry, nowMs, this.options.ttlMs)
    ) {
      return entry.value;
    }
    let grant: AccessGrant | undefined;
    try {
      grant = await this.state.accessGrant(tenantId, userId);
    } catch {
      grant = undefined;
    }
    if (grant === undefined) {
      try {
        grant = await this.source.fetch(tenantId, userId);
      } catch (error) {
        if (entry !== undefined) {
          return entry.value;
        }
        throw AuthenticationError.stateUnavailable(error);
      }
    }
    this.grants.set(key, grant, nowMs);
    return grant;
  }
}
