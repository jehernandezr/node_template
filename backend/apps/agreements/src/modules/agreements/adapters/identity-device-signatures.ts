import { Injectable } from '@nestjs/common';
import { AgreementsErrorCode } from '@contracts/agreements';
import {
  VerifyDeviceSignatureRpc,
  type DeviceSignatureFields,
} from '@contracts/identity';
import { InternalClient, PeerUnavailableError } from '@platform/internal-api';
import { IdGenerator } from '@platform/kernel';
import { RpcOutcomeKind } from '@platform/primitives';
import { AgreementsError } from '../domain/agreements.error.ts';
import { DeviceSignatures } from '../ports/device-signatures.ts';

/** `DeviceSignatures` through `identity.devices.verify-signature.v1`, which holds the devices' public keys. */
@Injectable()
export class IdentityDeviceSignatures extends DeviceSignatures {
  constructor(
    private readonly client: InternalClient,
    private readonly ids: IdGenerator,
  ) {
    super();
  }

  /** @throws PeerUnavailableError if identity does not answer. */
  override async verify(
    userId: string,
    action: string,
    bound: readonly string[],
    signature: DeviceSignatureFields,
  ): Promise<string> {
    const outcome = await this.client.call(
      VerifyDeviceSignatureRpc,
      { userId, action, bound: [...bound], signature },
      { idempotencyKey: this.ids.next().toString() },
    );
    if (outcome.kind === RpcOutcomeKind.BusinessError) {
      throw new AgreementsError(AgreementsErrorCode.SignatureInvalid);
    }
    if (outcome.kind !== RpcOutcomeKind.Success) {
      throw new PeerUnavailableError(VerifyDeviceSignatureRpc.id, outcome.kind);
    }
    return outcome.value.deviceId;
  }
}
