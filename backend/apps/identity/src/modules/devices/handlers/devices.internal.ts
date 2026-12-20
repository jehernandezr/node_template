import { Injectable } from '@nestjs/common';
import { InternalHandler } from '@platform/internal-api/nest';
import type { HandlerResult } from '@platform/internal-api';
import { RpcOutcome } from '@platform/primitives';
import {
  DropPushTokenRpc,
  ListPushTargetsRpc,
  type DropPushTokenInput,
  type DropPushTokenResult,
  type ListPushTargetsInput,
  type PushTargets,
} from '@contracts/identity';
import { PushTargetsUseCase } from '../application/push-targets.use-case.ts';

/** Internal RPCs notifications calls to find the push targets of a user and drop the tokens a provider rejects. */
@Injectable()
export class DevicesInternalHandler {
  constructor(private readonly pushTargets: PushTargetsUseCase) {}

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
      outcome: RpcOutcome.success(await this.pushTargets.list(input.user)),
    };
  }

  /**
   * Internal RPC that removes a push token the provider answered as unregistered.
   * @param input Device and the rejected token.
   * @returns Whether the device still held it.
   */
  @InternalHandler(DropPushTokenRpc)
  async dropPushToken(
    input: DropPushTokenInput,
  ): Promise<HandlerResult<DropPushTokenResult>> {
    const dropped = await this.pushTargets.drop(
      input.user,
      input.deviceId,
      input.pushToken,
    );
    return { outcome: RpcOutcome.success({ dropped }) };
  }
}
