import { TenantId, type Clock } from '@platform/kernel';
import { ShardingGuard } from './errors/sharding-guard.ts';
import { DirectoryChangeApplier } from './router/directory-change-applier.ts';
import { InstanceResolver } from './router/instance-resolver.ts';
import { InvalidationLog } from './router/invalidation-log.ts';
import { PlacementCache } from './router/placement-cache.ts';
import { PlacementInvalidator } from './router/placement-invalidator.ts';
import { PlacementLoader } from './router/placement-loader.ts';
import { RoutingKeyNormalizer } from './router/routing-key-normalizer.ts';
import type { ShardingStrategy } from './sharding-strategy.ts';
import { ShardingError } from './errors/sharding-error.ts';
import { ShardingErrorCode } from './errors/sharding-error-code.enum.ts';
import { WrongRegionError } from './errors/wrong-region.error.ts';
import { ShardKey } from './model/shard-key.enum.ts';
import type { ShardDirectoryChanged } from './model/shard-directory-changed.ts';
import type { TenantPlacement } from './model/tenant-placement.ts';
import type { ShardDirectoryChangeSubscriber } from './ports/shard-directory-change-subscriber.ts';
import type { InvalidateOptions } from './router/invalidate-options.ts';
import { LookupBudget } from './router/lookup-budget.ts';
import type { ShardRouterOptions } from './router/shard-router-options.ts';
import { PlacementWriteRule } from './router/placement-write-rule.ts';
import type { TenantStatus } from './model/tenant-status.enum.ts';
import type { Deadline } from '@platform/primitives';

/** Intent of a request. Reading is always allowed; writing requires an `Active` tenant. */
export enum ShardAccess {
  Read = 'read',
  Write = 'write',
}

/** Input of `ShardRouter.resolve`. */
export interface ResolveRequest {
  /** UUIDv7 by default (see `tenantIdPattern`). */
  readonly tenantId: string;
  readonly keyKind: ShardKey;
  /** Required except with `ShardKey.Tenant`. At most `maxKeyLength` characters. */
  readonly keyValue?: string;
  readonly access: ShardAccess;
  /** Time budget of the lookup. When it expires, `resolve` rejects with `DeadlineExceededError`. */
  readonly deadline?: Deadline;
  /** Cancels the lookup. `resolve` rejects with the signal `reason`. */
  readonly signal?: AbortSignal;
}

/** Result of routing a request to a physical instance. */
export interface ResolvedShard {
  readonly tenantId: string;
  readonly region: string;
  readonly logicalShard: string;
  /** Physical instance that hosts the logical shard. */
  readonly instance: string;
  readonly status: TenantStatus;
}

/**
 * Routes a request to its physical instance: tenant, region, shard group,
 * logical shard and instance.
 *
 * Tenant ids and routing keys are lowercased before
 * use; the directory must store lowercase ids. A key longer than
 * `maxKeyLength` is rejected.
 *
 * A placement is looked up in the in-process map, then in the shared cache and
 * finally in the directory. Simultaneous misses for the same tenant share
 * a single load. An invalidation after a load starts makes its
 * result reach the requester without being cached. Across processes, `invalidate`
 * leaves a versioned tombstone in the shared cache and publishes the change.
 *
 * Adding a shard to a group is only valid with a move saga and the
 * tenant in `Migrating`: the new placement version gets a new ring and
 * writes stay blocked until the move finishes.
 */
export class ShardRouter {
  private static readonly DEFAULTS = {
    localTtlMs: 60_000,
    sharedTtlMs: 300_000,
    tombstoneTtlMs: 30_000,
    maxPlacements: 10_000,
    maxInstances: 10_000,
    maxKeyLength: 256,
  } as const;

  private readonly clock: Clock;
  private readonly strategy: ShardingStrategy;
  private readonly currentRegion: string | null;
  private readonly regionUrls: ReadonlyMap<string, string>;
  private readonly normalizer: RoutingKeyNormalizer;
  private readonly cache: PlacementCache;
  private readonly loader: PlacementLoader;
  private readonly instances: InstanceResolver;
  private readonly invalidator: PlacementInvalidator;
  private readonly applier: DirectoryChangeApplier;

  /** @throws ShardingError `InvalidConfiguration` when a TTL, a limit or the pattern is invalid. */
  constructor(options: ShardRouterOptions) {
    const defaults = ShardRouter.DEFAULTS;
    const localTtlMs = options.localTtlMs ?? defaults.localTtlMs;
    const sharedTtlMs = options.sharedTtlMs ?? defaults.sharedTtlMs;
    const tombstoneTtlMs = options.tombstoneTtlMs ?? defaults.tombstoneTtlMs;
    const maxPlacements = options.maxPlacements ?? defaults.maxPlacements;
    const maxInstances = options.maxInstances ?? defaults.maxInstances;
    const maxKeyLength = options.maxKeyLength ?? defaults.maxKeyLength;
    ShardingGuard.instance.nonNegativeFinite('localTtlMs', localTtlMs);
    ShardingGuard.instance.nonNegativeFinite('sharedTtlMs', sharedTtlMs);
    ShardingGuard.instance.nonNegativeFinite('tombstoneTtlMs', tombstoneTtlMs);
    if (tombstoneTtlMs === 0) {
      throw new ShardingError(
        ShardingErrorCode.InvalidConfiguration,
        'tombstoneTtlMs must be a finite number > 0',
        { details: { option: 'tombstoneTtlMs' } },
      );
    }
    ShardingGuard.instance.positiveInteger('maxPlacements', maxPlacements);
    ShardingGuard.instance.positiveInteger('maxInstances', maxInstances);
    ShardingGuard.instance.positiveInteger('maxKeyLength', maxKeyLength);

    const onError = options.onCacheError ?? (() => undefined);
    const invalidations = new InvalidationLog(maxPlacements);
    this.clock = options.clock;
    this.strategy = options.strategy;
    this.currentRegion = options.currentRegion ?? null;
    this.regionUrls = new Map(
      (options.regions ?? []).map((region) => [region.code, region.apiBaseUrl]),
    );
    this.normalizer = new RoutingKeyNormalizer(
      options.tenantIdPattern ?? TenantId.DEFAULT_PATTERN,
      maxKeyLength,
    );
    this.cache = new PlacementCache(
      { localTtlMs, sharedTtlMs, tombstoneTtlMs, maxPlacements },
      options.clock,
      options.sharedCache,
      onError,
    );
    this.instances = new InstanceResolver(
      options.directory,
      options.clock,
      localTtlMs,
      maxInstances,
    );
    this.loader = new PlacementLoader(
      options.directory,
      this.cache,
      invalidations,
      options.clock,
      maxPlacements,
    );
    this.invalidator = new PlacementInvalidator(
      this.cache,
      this.instances,
      invalidations,
      this.normalizer,
      options.changes,
      onError,
    );
    this.applier = new DirectoryChangeApplier(
      this.cache,
      this.instances,
      invalidations,
      this.normalizer,
      onError,
    );
  }

  /**
   * Resolves the physical instance of a request.
   * @param request Key and intent.
   * @returns The resolved shard.
   * @throws ShardingError `KeyMissing`, `InvalidTenantId`, `InvalidKey`, `UnknownTenant`,
   *   `UnknownShard`, `TenantMigrating` or `TenantNotWritable`.
   * @throws WrongRegionError when the tenant lives in another region.
   * @throws DeadlineExceededError (`@platform/primitives`) if `request.deadline` expires first.
   * @throws The `reason` of `request.signal` if it aborts first.
   */
  async resolve(request: ResolveRequest): Promise<ResolvedShard> {
    const { normalizer, cache, loader, instances } = this;
    const budget = new LookupBudget(
      this.clock,
      request.deadline,
      request.signal,
    );
    budget.check();
    const tenantId = normalizer.tenantId(request.tenantId);
    const routingKey =
      request.keyKind === ShardKey.Tenant
        ? tenantId
        : normalizer.routingKey(request.keyKind, request.keyValue);

    const placement =
      cache.local(tenantId) ?? (await budget.wait(loader.loadOrJoin(tenantId)));
    if (
      this.currentRegion !== null &&
      placement.region !== this.currentRegion
    ) {
      throw new WrongRegionError(
        placement.region,
        this.regionUrls.get(placement.region),
      );
    }
    if (request.access === ShardAccess.Write) {
      PlacementWriteRule.assertWritable(tenantId, placement.status);
    }
    const logicalShard = this.selectLogicalShard(placement, routingKey);
    const instance =
      instances.cached(logicalShard) ??
      (await budget.wait(instances.load(logicalShard)));
    return {
      tenantId,
      region: placement.region,
      logicalShard,
      instance,
      status: placement.status,
    };
  }

  /**
   * Tenant placement, from the in-process cache or loaded, without checking region or status.
   * @param tenantId Tenant to read.
   * @returns The placement.
   * @throws ShardingError `KeyMissing`, `InvalidTenantId` or `UnknownTenant`.
   */
  async placement(tenantId: string): Promise<TenantPlacement> {
    const { normalizer, cache, loader } = this;
    const normalized = normalizer.tenantId(tenantId);
    return cache.local(normalized) ?? loader.loadOrJoin(normalized);
  }

  /**
   * Throws the same errors as a write `resolve`, for a result already in hand.
   * @param resolved Resolved shard.
   */
  assertWritable(resolved: ResolvedShard): void {
    PlacementWriteRule.assertWritable(resolved.tenantId, resolved.status);
  }

  /**
   * Discards a tenant placement and the instances of its shard group, leaves a versioned
   * tombstone in the shared cache and publishes the change to the other processes. Called
   * after the directory write is committed.
   * @param tenantId Tenant to invalidate.
   * @param options Version and whether to publish.
   * @throws ShardingError `KeyMissing` or `InvalidTenantId` for a bad id, `InvalidConfiguration`
   *   when `options.version` is not a non-negative integer.
   */
  invalidate(tenantId: string, options: InvalidateOptions = {}): Promise<void> {
    return this.invalidator.invalidate(tenantId, options);
  }

  /**
   * Applies a change published by another process. Only changes in-process state. Never throws
   * on a bad event: reports it to `onCacheError` and ignores it.
   * @param event Directory change.
   */
  applyDirectoryChange(event: ShardDirectoryChanged): void {
    this.applier.apply(event);
  }

  /**
   * Subscribes this router to directory changes from every process.
   * @returns a function that stops listening.
   * @param subscriber Source of the changes.
   */
  listen(
    subscriber: ShardDirectoryChangeSubscriber,
  ): Promise<() => Promise<void>> {
    return subscriber.subscribe((event) => this.applyDirectoryChange(event));
  }

  /**
   * Stops caching placements and instances while directory changes cannot reach this process: every lookup reads
   * the directory until `resumeCaching`.
   */
  suspendCaching(): void {
    this.cache.suspend();
    this.instances.suspend();
  }

  /**
   * Caches again once directory changes reach this process, flushed: what the process cached is forgotten and the
   * shared placements written before now are ignored.
   */
  resumeCaching(): void {
    this.cache.resume();
    this.instances.resume();
  }

  /**
   * Deletes the cached instance of a logical shard, regardless of which placements reference it.
   * @param logicalShard Logical shard.
   */
  invalidateShard(logicalShard: string): void {
    this.instances.invalidate(logicalShard);
  }

  private selectLogicalShard(
    placement: TenantPlacement,
    routingKey: string,
  ): string {
    const [first] = placement.shardGroup;
    if (first === undefined) {
      throw new ShardingError(
        ShardingErrorCode.UnknownShard,
        'Tenant has no shards assigned',
        { details: { tenantId: placement.tenantId } },
      );
    }
    if (placement.shardGroup.length === 1) {
      return first;
    }
    return this.strategy.locate(
      routingKey,
      placement.shardGroup,
      placement.version,
    );
  }
}
