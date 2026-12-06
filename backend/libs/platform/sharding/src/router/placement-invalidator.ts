import { ShardingGuard } from '../errors/sharding-guard.ts';
import { ShardingEvent } from '../model/sharding-event.enum.ts';
import { ShardDirectoryChangeKind } from '../model/shard-directory-change-kind.enum.ts';
import type { ShardDirectoryChanged } from '../model/shard-directory-changed.ts';
import type { ShardDirectoryChangePublisher } from '../ports/shard-directory-change-publisher.ts';
import type { InstanceResolver } from './instance-resolver.ts';
import type { InvalidateOptions } from './invalidate-options.ts';
import type { InvalidationLog } from './invalidation-log.ts';
import type { PlacementCache } from './placement-cache.ts';
import { PlacementCodec } from './placement-codec.ts';
import type { RoutingKeyNormalizer } from './routing-key-normalizer.ts';
import { SharedRecordKind } from './shared-record-kind.enum.ts';

/** Invalidates a tenant placement at every level and notifies the other processes. */
export class PlacementInvalidator {
  constructor(
    private readonly cache: PlacementCache,
    private readonly instances: InstanceResolver,
    private readonly invalidations: InvalidationLog,
    private readonly normalizer: RoutingKeyNormalizer,
    private readonly publisher: ShardDirectoryChangePublisher | undefined,
    private readonly onError: (error: unknown) => void,
  ) {}

  /**
   * Discards the in-process placement and the instances of its shard group, replaces the
   * shared entry with a versioned tombstone and publishes
   * `ShardingEvent.ShardDirectoryChanged`. A cache or channel failure is reported to
   * `onError` and not thrown.
   * @param tenantId Tenant to invalidate.
   * @param options Version and whether to publish.
   * @throws ShardingError `KeyMissing` or `InvalidTenantId` for a bad id; `InvalidConfiguration`
   *   if `options.version` is not a non-negative integer.
   */
  async invalidate(
    tenantId: string,
    options: InvalidateOptions,
  ): Promise<void> {
    const id = this.normalizer.tenantId(tenantId);
    const { version } = options;
    if (version !== undefined) {
      ShardingGuard.instance.nonNegativeInteger('version', version);
    }
    this.invalidations.mark(id);
    if (version !== undefined) {
      this.cache.raiseMinVersion(id, version);
    }
    const local = this.cache.local(id);
    this.cache.drop(id);
    const shared = await this.cache.readShared(id);
    const group =
      local?.shardGroup ??
      (shared?.kind === SharedRecordKind.Placement
        ? shared.entry.placement.shardGroup
        : []);
    for (const shard of group) {
      this.instances.invalidate(shard);
    }
    await this.cache.writeTombstone(
      id,
      PlacementCodec.tombstoneVersion(local, shared, version),
    );
    await this.publish({
      type: ShardingEvent.ShardDirectoryChanged,
      kind: ShardDirectoryChangeKind.TenantPlacement,
      tenantId: id,
      ...(version === undefined ? {} : { version }),
    });
  }

  private async publish(event: ShardDirectoryChanged): Promise<void> {
    if (this.publisher === undefined) {
      return;
    }
    try {
      await this.publisher.publish(event);
    } catch (error) {
      this.onError(error);
    }
  }
}
