import { Injectable } from '@nestjs/common';
import { InternalHandler } from '@platform/internal-api/nest';
import type { HandlerResult } from '@platform/internal-api';
import { RpcOutcome } from '@platform/primitives';
import {
  ListPushTargetsRpc,
  type ListPushTargetsInput,
  type PushTargets,
} from '@contracts/identity';
import { ListPushTargetsUseCase } from '../application/list-push-targets.use-case.ts';

/** Internal RPC notifications calls to find the push targets of a user. */
@Injectable()
export class DevicesInternalHandler {
  constructor(private readonly pushTargets: ListPushTargetsUseCase) {}

  /**
   * Internal RPC that lists the push targets of a user.
   * @param input User to read.
   * @returns Its push targets.
   */
  @InternalHandler(ListPushTargetsRpc)
  async listPushTargets(
    input: ListPushTargetsInput,
  ): Promise<HandlerResult<PushTargets>> {
    return {
      outcome: RpcOutcome.success(await this.pushTargets.execute(input.user)),
    };
  }
}
