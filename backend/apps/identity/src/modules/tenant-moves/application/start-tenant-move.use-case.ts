import { Injectable } from '@nestjs/common';
import { IdentityErrorCode, IdentitySaga } from '@contracts/identity';
import { Clock, IdGenerator, TenantId } from '@platform/kernel';
import { ServiceRegions } from '@platform/service';
import { TenantMoveTargets } from '@platform/tenant-move';
import { IdentitySettings } from '../../../identity.settings.ts';
import { TenantMoveOptions } from './tenant-move-options.ts';
import { IdentityError } from '../../../shared/errors/identity.error.ts';
import { IdentitySagas } from '../../sagas/index.ts';
import { TenantsFacade } from '../../tenants/index.ts';
import { TenantMoveLog } from '../ports/tenant-move-log.ts';
import { TenantMoveOrigins } from '../ports/tenant-move-origins.ts';
import { TenantMovePolicy } from '../domain/tenant-move-policy.ts';
import { TenantMoveStatus } from '../domain/tenant-move-status.enum.ts';
import { MoveTenantSaga } from './sagas/move-tenant/move-tenant.saga.ts';

/** What the requester of a move asks for: the tenant and the target shard group. */
export interface TenantMoveRequest {
  readonly tenantId: string;
  readonly targetGroup: string;
}

/** What the launch returns: the move's id and its saga's id. */
export interface TenantMoveLaunch {
  readonly moveId: string;
  readonly sagaId: string;
}

/**
 * Launches a tenant's move: validates the tenant and the target, records it in `tenant_moves` and starts `MoveTenant`.
 * The saga starts with the deadline `TENANT_MOVE_DEADLINE_MS`. The saga's log lives in the platform tenant's shard, which is never moved: the one of the tenant being
 * moved would be left behind its own barrier.
 */
@Injectable()
export class StartTenantMoveUseCase {
  /** How long a recorded move whose saga is not settled counts as starting, so a concurrent start does not close it. */
  private static readonly START_WINDOW_MS = 60_000;

  constructor(
    private readonly tenants: TenantsFacade,
    private readonly targets: TenantMoveTargets,
    private readonly regions: ServiceRegions,
    private readonly log: TenantMoveLog,
    private readonly sagas: IdentitySagas,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
    private readonly settings: IdentitySettings,
    private readonly moveSettings: TenantMoveOptions,
    private readonly origins: TenantMoveOrigins,
  ) {}

  /**
   * Launches the move of an organization tenant to another shard group or region.
   * @param request Tenant and target.
   * @returns The move and its saga.
   * @throws IdentityError `IDENTITY.TENANT.NOT_FOUND` if the tenant does not exist.
   * @throws IdentityError `IDENTITY.TENANT_MOVE.NOT_MOVABLE` if it is not an organization, or it does not live in one
   *   configured shard group, to which an undone move points it back.
   * @throws IdentityError `IDENTITY.TENANT_MOVE.UNKNOWN_TARGET` if the group is not configured or its region is not part of the
   *   deployment.
   * @throws IdentityError `IDENTITY.TENANT_MOVE.IN_PROGRESS` if the tenant already has an unfinished move.
   */
  async execute(request: TenantMoveRequest): Promise<TenantMoveLaunch> {
    const tenantId = TenantId.from(request.tenantId).value;
    const tenant = await this.tenants.get(tenantId);
    TenantMovePolicy.assertMovable(tenant);
    const targetRegion = this.regionOf(request.targetGroup);
    const origin = await this.origins.originOf(tenantId);
    if (origin === undefined) {
      throw new IdentityError(IdentityErrorCode.TenantMoveNotMovable);
    }
    await this.assertNoMoveInProgress(tenantId);

    const launch = {
      moveId: this.ids.next().toString(),
      sagaId: this.ids.next().toString(),
    };
    const started = await this.log.start({
      ...launch,
      tenantId,
      targetGroup: request.targetGroup,
      targetRegion,
      status: TenantMoveStatus.Running,
      startedAt: this.clock.now(),
    });
    if (!started) {
      throw new IdentityError(IdentityErrorCode.TenantMoveInProgress);
    }
    const platformTenantId = this.settings.values.IDENTITY_PLATFORM_TENANT_ID;
    await this.sagas.start({
      definition: MoveTenantSaga,
      saga: IdentitySaga.MoveTenant,
      sagaId: launch.sagaId,
      tenantId: platformTenantId,
      requestedBy: platformTenantId,
      deadlineMs: this.moveSettings.values.TENANT_MOVE_DEADLINE_MS,
      state: {
        moveId: launch.moveId,
        tenantId,
        targetGroup: request.targetGroup,
        targetRegion,
        sourceGroup: origin.group,
        sourceRegion: origin.region,
      },
    });
    return launch;
  }

  private regionOf(group: string): string {
    const target = this.targets.find(group);
    const known = this.regions.all();
    const regionDeclared =
      target !== undefined &&
      (known.length === 0 ||
        known.some((region) => region.code === target.region));
    if (target === undefined || !regionDeclared) {
      throw new IdentityError(IdentityErrorCode.TenantMoveUnknownTarget);
    }
    return target.region;
  }

  /**
   * A recorded move whose saga finished without touching identity, for example compensated in its first step, was left in progress
   * in the log: it is closed as cancelled and does not block a new one. A move recorded less than `START_WINDOW_MS` ago is
   * still starting, since its saga is started after the record, and blocks a concurrent start.
   */
  private async assertNoMoveInProgress(tenantId: string): Promise<void> {
    const running = await this.log.runningFor(tenantId);
    if (running === undefined) {
      return;
    }
    const starting =
      this.clock.now().getTime() - running.startedAt.getTime() <
      StartTenantMoveUseCase.START_WINDOW_MS;
    if (starting || (await this.sagas.isUnsettled(running.sagaId))) {
      throw new IdentityError(IdentityErrorCode.TenantMoveInProgress);
    }
    await this.log.markAborted(running.moveId);
  }
}
