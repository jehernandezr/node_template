import type { DeviceSignatureFields } from '@contracts/identity';

/** Checks with identity that a registered device of a person signed an acceptance. */
export abstract class DeviceSignatures {
  /**
   * Verifies the signature and spends its nonce.
   * @param userId Person who accepts.
   * @param action Acceptance route id the device signed for.
   * @param bound Version id and document hash, in that order.
   * @param signature Signature fields of the request.
   * @returns The public id of the device that signed.
   * @throws AgreementsError `SIGNATURE.INVALID` if it does not hold.
   */
  abstract verify(
    userId: string,
    action: string,
    bound: readonly string[],
    signature: DeviceSignatureFields,
  ): Promise<string>;
}
