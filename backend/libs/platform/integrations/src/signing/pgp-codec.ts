/**
 * OpenPGP for the partners that exchange files that way: a file sent is encrypted to the partner's key and signed with
 * ours, a file received is decrypted with ours and must carry the partner's signature. The real adapter wraps an
 * OpenPGP implementation with the keys from the secret store; `SandboxPgpCodec` stands in for it locally.
 */
export abstract class PgpCodec {
  /**
   * Encrypts a file to a partner and signs it.
   * @param plain Bytes of the file.
   * @param partner Partner the file is for, which names its key.
   * @returns The ASCII-armored message.
   */
  abstract seal(plain: Uint8Array, partner: string): Promise<string>;

  /**
   * Decrypts a file from a partner and checks its signature.
   * @param armored ASCII-armored message.
   * @param partner Partner it must come from.
   * @returns The bytes of the file.
   * @throws IntegrationError `InvalidSignature` if it is not for us or not signed by that partner.
   */
  abstract open(armored: string, partner: string): Promise<Uint8Array>;
}
