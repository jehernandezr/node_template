import {
  ShardAccess,
  type ShardRouter,
  type TenantWriteWaiter,
} from '@platform/sharding';
import type { ShardDataSources } from './shard-data-sources.ts';
import { ShardTargets } from './shard-targets.ts';
import type { ResolvedShard } from '@platform/sharding';
import type { DataSource } from 'typeorm';
import type { ShardTarget } from './model/shard-target.ts';

/** What is to be resolved: the target and the access intent. */
export interface ShardRequest {
  readonly target: ShardTarget;
  readonly access: ShardAccess;
}

/** An already resolved shard and its initialized `DataSource`. */
export interface ShardHandle {
  readonly resolved: ResolvedShard;
  readonly dataSource: DataSource;
}

/**
 * Turns a `ShardTarget` into the `DataSource` of its shard through `ShardRouter`. It reads no context: the caller
 * names the target.
 */
export class ShardResolver {
  /**
   * @param writeWaiter Holds a write while its routing tenant relocates; without it writes never wait.
   */
  constructor(
    private readonly router: ShardRouter,
    private readonly sources: ShardDataSources,
    private readonly writeWaiter?: TenantWriteWaiter,
  ) {}

  /**
   * Resolves the shard of a target. A write first waits for the write gate of its routing tenant.
   * @param request Target and intent.
   * @returns The shard handle.
   * @throws ShardingError and `WrongRegionError` thrown by `ShardRouter.resolve`.
   * @throws ShardingError `TenantMigrating` if a write waits longer than allowed for its tenant to finish
   * relocating.
   */
  async resolve(request: ShardRequest): Promise<ShardHandle> {
    const tenantId = ShardTargets.routingTenantOf(request.target);
    if (request.access === ShardAccess.Write) {
      await this.writeWaiter?.awaitOpen(tenantId);
    }
    const resolved = await this.router.resolve({
      tenantId,
      ...ShardTargets.routingKeyOf(request.target),
      access: request.access,
    });
    const dataSource = await this.sources.get(resolved);
    return { resolved, dataSource };
  }

  /**
   * Forgets the cached instance of a logical shard, so the next request reads the directory.
   * @param logicalShard Logical shard.
   */
  forgetInstance(logicalShard: string): void {
    this.router.invalidateShard(logicalShard);
  }
}
