import { AgreementsErrorCode } from '@contracts/agreements';
import type { DeviceSignatureFields } from '@contracts/identity';
import { AgreementsError } from '../../../domain/agreements.error.ts';
import { DeviceSignatures } from '../../../ports/device-signatures.ts';

/** Accepts only the signatures a test registered, over exactly that person, action and bound values. */
export class KnownDeviceSignatures extends DeviceSignatures {
  private readonly known = new Set<string>();

  /**
   * Registers a signature as valid.
   * @param userId Person.
   * @param action Action signed.
   * @param bound Values signed.
   * @param signature Signature fields.
   */
  register(
    userId: string,
    action: string,
    bound: readonly string[],
    signature: DeviceSignatureFields,
  ): void {
    this.known.add(
      KnownDeviceSignatures.keyOf(userId, action, bound, signature),
    );
  }

  override async verify(
    userId: string,
    action: string,
    bound: readonly string[],
    signature: DeviceSignatureFields,
  ): Promise<string> {
    const key = KnownDeviceSignatures.keyOf(userId, action, bound, signature);
    if (!this.known.delete(key)) {
      throw new AgreementsError(AgreementsErrorCode.SignatureInvalid);
    }
    return signature.deviceId;
  }

  private static keyOf(
    userId: string,
    action: string,
    bound: readonly string[],
    signature: DeviceSignatureFields,
  ): string {
    return JSON.stringify([userId, action, bound, signature]);
  }
}
