import { ShardingError } from '../errors/sharding-error.ts';
import { ShardingErrorCode } from '../errors/sharding-error-code.enum.ts';
import { TenantStatus } from '../model/tenant-status.enum.ts';
import { TenantWriteGate } from '../ports/tenant-write-gate.ts';
import type { ShardRouter } from '../shard-router.ts';
import type { PlacementTransition } from './placement-transition.ts';

/**
 * Gate in the shard directory: closing it means leaving the placement in `Migrating`. Processes learn about it
 * through the router change channel, and the cached placement is enough to decide whether to wait. A tenant without a
 * placement, such as one being created, is not moving: its gate is open and the router decides whether it exists.
 * The placement does not record the move that closed it: a second move of a tenant whose placement is `Migrating` is
 * refused before it can close or open the gate (`MOVE_IN_PROGRESS`).
 */
export class DirectoryWriteGate extends TenantWriteGate {
  constructor(
    private readonly router: ShardRouter,
    private readonly transition: PlacementTransition,
  ) {
    super();
  }

  override async isClosed(tenantId: string): Promise<boolean> {
    try {
      const placement = await this.router.placement(tenantId);
      return placement.status === TenantStatus.Migrating;
    } catch (error) {
      if (
        error instanceof ShardingError &&
        error.code === ShardingErrorCode.UnknownTenant
      ) {
        return false;
      }
      throw error;
    }
  }

  override async close(tenantId: string): Promise<boolean> {
    await this.transition.apply(tenantId, (current) =>
      current.status === TenantStatus.Migrating
        ? undefined
        : { status: TenantStatus.Migrating },
    );
    return true;
  }

  override async open(tenantId: string): Promise<void> {
    await this.transition.apply(tenantId, (current) =>
      current.status === TenantStatus.Active
        ? undefined
        : { status: TenantStatus.Active },
    );
  }
}
