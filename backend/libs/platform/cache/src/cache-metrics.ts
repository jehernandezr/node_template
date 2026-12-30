import { ErrorDescriptor } from '@platform/kernel';
import type { MetricsPort } from '@platform/observability';

/** Names of the `@platform/cache` metrics. */
export enum CacheMetricName {
  Errors = 'platform.cache.errors',
  Lookups = 'platform.cache.lookups',
}

/** Attributes of the `@platform/cache` metrics. Their cardinality is low. */
export enum CacheMetricAttribute {
  Cache = 'cache',
  Result = 'result',
  ErrorCode = 'error.code',
  ErrorName = 'error.name',
}

/** Result of a cache read. */
export enum CacheLookupResult {
  Hit = 'hit',
  Miss = 'miss',
}

/** Publishes the `@platform/cache` metrics through the metrics port. */
export class CacheMetrics {
  constructor(private readonly metrics: MetricsPort) {}

  /**
   * Counts an absorbed failure, with its name and its code if it has them.
   * @param error Failure.
   * @param cacheName Name of the cache.
   */
  reportError(error: unknown, cacheName?: string): void {
    const described = ErrorDescriptor.describe(error);
    const attributes: Record<string, string> = {
      [CacheMetricAttribute.ErrorName]: described.name,
    };
    if (described.code !== undefined) {
      attributes[CacheMetricAttribute.ErrorCode] = described.code;
    }
    if (cacheName !== undefined) {
      attributes[CacheMetricAttribute.Cache] = cacheName;
    }
    this.metrics.increment(CacheMetricName.Errors, attributes);
  }

  /**
   * Counts a read by result (`hit` or `miss`).
   * @param result Hit or miss.
   * @param cacheName Name of the cache.
   */
  recordLookup(result: CacheLookupResult, cacheName?: string): void {
    const attributes: Record<string, string> = {
      [CacheMetricAttribute.Result]: result,
    };
    if (cacheName !== undefined) {
      attributes[CacheMetricAttribute.Cache] = cacheName;
    }
    this.metrics.increment(CacheMetricName.Lookups, attributes);
  }
}
