import type { Clock } from '@platform/kernel';
import { AuthenticationError } from '../errors/authentication.error.ts';
import { TtlLruCache } from '../state/ttl-lru-cache.ts';
import type { CachedAccessOptions } from './cached-access-options.ts';
import { CustomerAccessResolver } from './customer-access-resolver.ts';
import type { CustomerGrant } from './customer-grant.ts';
import type { CustomerGrantSource } from './customer-grant-source.ts';

/**
 * Reads a customer's permissions from `CustomerGrantSource` and keeps them in memory for `options.ttlMs`, so a
 * change the business makes reaches every service within that time. If the source fails, it answers with the
 * last grant it read.
 */
export class CachedCustomerAccessResolver extends CustomerAccessResolver {
  private readonly grants: TtlLruCache<CustomerGrant>;

  constructor(
    private readonly source: CustomerGrantSource,
    private readonly clock: Clock,
    private readonly options: CachedAccessOptions,
  ) {
    super();
    this.grants = new TtlLruCache(options.maxEntries);
  }

  override async resolve(
    tenantId: string,
    customerId: string,
  ): Promise<CustomerGrant> {
    const nowMs = this.clock.now().getTime();
    const key = `${tenantId}:${customerId}`;
    const entry = this.grants.get(key);
    if (
      entry !== null &&
      this.grants.isFresh(entry, nowMs, this.options.ttlMs)
    ) {
      return entry.value;
    }
    let grant: CustomerGrant;
    try {
      grant = await this.source.fetch(tenantId, customerId);
    } catch (error) {
      if (entry !== null) {
        return entry.value;
      }
      throw AuthenticationError.stateUnavailable(error);
    }
    this.grants.set(key, grant, nowMs);
    return grant;
  }
}
