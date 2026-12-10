import type { ShardLocation, TenantWriteFence } from '@platform/persistence';
import { TenantMoveFence } from '../application/tenant-move-fence.ts';
import type { ShardConnections } from '../transfer/typeorm/shard-connections.ts';

/** `TenantMoveFence` over the persistence write fence of each shard. */
export class ShardTenantMoveFence extends TenantMoveFence {
  constructor(
    private readonly fence: TenantWriteFence,
    private readonly connections: ShardConnections,
  ) {
    super();
  }

  /** Raises the fence of the move on the shard. */
  override async raise(
    shard: ShardLocation,
    tenantId: string,
    moveId: string,
  ): Promise<void> {
    await this.fence.raise(await this.connections.get(shard), tenantId, moveId);
  }

  /** Marks the fence of the move as pivoted on the shard. */
  override async markSwitched(
    shard: ShardLocation,
    tenantId: string,
    moveId: string,
  ): Promise<void> {
    await this.fence.markSwitched(
      await this.connections.get(shard),
      tenantId,
      moveId,
    );
  }

  /** Marks the fence of the move as not switched on the shard again. */
  override async unmarkSwitched(
    shard: ShardLocation,
    tenantId: string,
    moveId: string,
  ): Promise<void> {
    await this.fence.unmarkSwitched(
      await this.connections.get(shard),
      tenantId,
      moveId,
    );
  }

  /** The move whose fence is raised on the shard, or `null`. */
  override async raisedBy(
    shard: ShardLocation,
    tenantId: string,
  ): Promise<string | null> {
    return (
      (await this.fence.raisedBy(
        await this.connections.get(shard),
        tenantId,
      )) ?? null
    );
  }

  /** The move whose fence is raised on the shard without pivoting, or `null`. */
  override async unswitchedBy(
    shard: ShardLocation,
    tenantId: string,
  ): Promise<string | null> {
    return (
      (await this.fence.unswitchedBy(
        await this.connections.get(shard),
        tenantId,
      )) ?? null
    );
  }

  /** Lets the tenant write again on the shard by removing only the fence this move raised. */
  override async lower(
    shard: ShardLocation,
    tenantId: string,
    moveId: string,
  ): Promise<void> {
    await this.fence.lower(await this.connections.get(shard), tenantId, moveId);
  }

  /** Removes every fence of the tenant on the shard, such as one an earlier move left on the shard it now returns to. */
  override async lowerAny(
    shard: ShardLocation,
    tenantId: string,
  ): Promise<void> {
    await this.fence.lowerAny(await this.connections.get(shard), tenantId);
  }
}
