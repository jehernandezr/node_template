import { Injectable } from '@nestjs/common';
import {
  FinishTenantMoveRpc,
  ListTenantMoveTargetsRpc,
  StartTenantMoveRpc,
  type StartTenantMoveInput,
  type TenantRefInput,
  type TenantMoveLaunch,
  type TenantMoveTargetList,
} from '@contracts/identity';
import type { TenantMoveAck, TenantMoveRef } from '@contracts/platform';
import type { HandlerResult } from '@platform/internal-api';
import { InternalHandler } from '@platform/internal-api/nest';
import { RpcOutcome } from '@platform/primitives';
import { FinishTenantMoveUseCase } from '../application/finish-tenant-move.use-case.ts';
import { StartTenantMoveUseCase } from '../application/start-tenant-move.use-case.ts';

/**
 * The tenant move RPCs only identity handles, since the move log lives in its catalog: the backoffice starts a move and
 * lists its targets, and the last step of `MoveTenant` records the switch.
 */
@Injectable()
export class TenantMovesInternalHandler {
  constructor(
    private readonly finishMove: FinishTenantMoveUseCase,
    private readonly startMove: StartTenantMoveUseCase,
  ) {}

  /**
   * Internal RPC the backoffice calls to move a tenant to another shard group.
   * @param input Tenant, target group, operator and reason.
   * @returns The move and its saga.
   */
  @InternalHandler(StartTenantMoveRpc)
  async start(
    input: StartTenantMoveInput,
  ): Promise<HandlerResult<TenantMoveLaunch>> {
    return {
      outcome: RpcOutcome.success(await this.startMove.execute(input)),
    };
  }

  /**
   * Internal RPC the backoffice calls to offer the shard groups a tenant can move to.
   * @param input Tenant to move.
   * @returns The groups and their regions.
   */
  @InternalHandler(ListTenantMoveTargetsRpc)
  async targets(
    input: TenantRefInput,
  ): Promise<HandlerResult<TenantMoveTargetList>> {
    return {
      outcome: RpcOutcome.success({
        targets: await this.startMove.targetOptions(input.tenantId),
      }),
    };
  }

  /**
   * Internal RPC the move saga calls when the tenant was switched.
   * @param input Tenant and move.
   * @returns The acknowledgment.
   */
  @InternalHandler(FinishTenantMoveRpc)
  async finish(input: TenantMoveRef): Promise<HandlerResult<TenantMoveAck>> {
    return {
      outcome: RpcOutcome.success(await this.finishMove.execute(input)),
    };
  }
}
