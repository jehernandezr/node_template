import { Injectable } from '@nestjs/common';
import { InternalHandler } from '@platform/internal-api/nest';
import type { HandlerResult } from '@platform/internal-api';
import { RpcOutcome } from '@platform/primitives';
import {
  DropPushTokenRpc,
  IdentityErrorCode,
  ListPushTargetsRpc,
  VerifyDeviceSignatureRpc,
  type DropPushTokenInput,
  type DropPushTokenResult,
  type ListPushTargetsInput,
  type PushTargets,
  type VerifyDeviceSignatureInput,
  type VerifyDeviceSignatureResult,
} from '@contracts/identity';
import { PushTargetsUseCase } from '../application/push-targets.use-case.ts';
import { SignedDeviceRequest } from '../application/signed-device-request.ts';
import { DeviceRoute } from '../domain/device-route.ts';

/**
 * Internal RPCs notifications calls to find the push targets of a user and drop the tokens a provider rejects, and
 * agreements calls to verify a document signed with a device's key.
 */
@Injectable()
export class DevicesInternalHandler {
  constructor(
    private readonly pushTargets: PushTargetsUseCase,
    private readonly signatures: SignedDeviceRequest,
  ) {}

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

  /**
   * Internal RPC that verifies a device signature for a person and spends its nonce. A device of another person is
   * refused before the signature is checked, so its nonce stays unspent.
   * @param input Person, action, bound values and signature.
   * @returns The public id of the device that signed.
   */
  @InternalHandler(VerifyDeviceSignatureRpc)
  async verifySignature(
    input: VerifyDeviceSignatureInput,
  ): Promise<HandlerResult<VerifyDeviceSignatureResult>> {
    const signed =
      DeviceRoute.parse(input.signature.deviceId)?.user.userId === input.userId
        ? await this.signatures.check(
            input.action,
            input.signature,
            input.bound,
          )
        : null;
    if (signed === null) {
      return {
        outcome: RpcOutcome.businessError(
          IdentityErrorCode.DeviceSignatureInvalid,
        ),
      };
    }
    return {
      outcome: RpcOutcome.success({ deviceId: input.signature.deviceId }),
    };
  }
}
