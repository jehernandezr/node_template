import { Injectable } from '@nestjs/common';
import {
  IdentityErrorCode,
  type TenantMoveLaunch,
  type TenantMoveTargetOption,
} from '@contracts/identity';
import { SagaType } from '@contracts/sagas';
import { Clock, IdGenerator, TenantId } from '@platform/kernel';
import { ServiceRegions } from '@platform/service';
import { TenantMoveTargets } from '@platform/tenant-move';
import { IdentitySettings } from '../../../identity.settings.ts';
import { TenantMoveOptions } from './tenant-move-options.ts';
import { IdentityError } from '../../../shared/errors/identity.error.ts';
import { SagaRequests } from '../../../shared/sagas/saga-requests.ts';
import { TenantsFacade } from '../../tenants/index.ts';
import { TenantMoveLog } from '../ports/tenant-move-log.ts';
import { TenantMoveOrigins } from '../ports/tenant-move-origins.ts';
import { TenantMovePolicy } from '../domain/tenant-move-policy.ts';
import { TenantMoveStatus } from '../domain/tenant-move-status.enum.ts';

/** What the requester of a move asks for: the tenant, the target shard group and, for an operator, who and why. */
export interface TenantMoveRequest {
  readonly tenantId: string;
  readonly targetGroup: string;
  readonly requestedBy?: string;
  readonly reason?: string;
}

/**
 * Launches a tenant's move: validates the tenant and the target, records it in `tenant_moves` and starts `MoveTenant`.
 * The saga starts with the deadline `TENANT_MOVE_DEADLINE_MS`. Its log lives in the saga log database, which a tenant move
 * never touches, so the barrier on the tenant being moved does not stop it.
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
    private readonly sagas: SagaRequests,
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
    if (origin === null) {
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
      ...(request.requestedBy === undefined
        ? {}
        : { requestedBy: request.requestedBy }),
      ...(request.reason === undefined ? {} : { reason: request.reason }),
    });
    if (!started) {
      throw new IdentityError(IdentityErrorCode.TenantMoveInProgress);
    }
    const platformTenantId = this.settings.values.IDENTITY_PLATFORM_TENANT_ID;
    await this.sagas.start({
      sagaId: launch.sagaId,
      tenantId,
      requestedBy: platformTenantId,
      deadlineMs: this.moveSettings.values.TENANT_MOVE_DEADLINE_MS,
      saga: {
        type: SagaType.MoveTenant,
        state: {
          moveId: launch.moveId,
          tenantId,
          targetGroup: request.targetGroup,
          targetRegion,
          sourceGroup: origin.group,
          sourceRegion: origin.region,
        },
      },
    });
    return launch;
  }

  /**
   * The shard groups a tenant can move to: the configured targets whose region is part of the deployment, without the
   * group it lives in.
   * @param tenantId Tenant to move.
   * @returns Each group and its region.
   */
  async targetOptions(tenantId: string): Promise<TenantMoveTargetOption[]> {
    const origin = await this.origins.originOf(TenantId.from(tenantId).value);
    return this.targets
      .all()
      .filter(
        (target) =>
          target.group !== origin?.group && this.isDeployed(target.region),
      )
      .map((target) => ({ group: target.group, region: target.region }));
  }

  private regionOf(group: string): string {
    const target = this.targets.find(group);
    if (target === null || !this.isDeployed(target.region)) {
      throw new IdentityError(IdentityErrorCode.TenantMoveUnknownTarget);
    }
    return target.region;
  }

  private isDeployed(code: string): boolean {
    const known = this.regions.all();
    return known.length === 0 || known.some((region) => region.code === code);
  }

  /**
   * A recorded move whose saga finished without touching identity, for example compensated in its first step, was left in progress
   * in the log: it is closed as cancelled and does not block a new one. A move recorded less than `START_WINDOW_MS` ago is
   * still starting, since its saga is started after the record, and blocks a concurrent start.
   */
  private async assertNoMoveInProgress(tenantId: string): Promise<void> {
    const running = await this.log.runningFor(tenantId);
    if (running === null) {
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
