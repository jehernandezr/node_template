/**
 * Encrypts secrets the server needs to read later, such as the TOTP one. Each secret is bound to its owner: a sealed
 * secret copied to another owner's row does not open.
 */
export abstract class SecretBox {
  /**
   * Encrypts a secret to store it.
   * @param plain Secret bytes.
   * @param owner Who the secret belongs to, such as the user id; opening it requires the same value.
   * @returns The sealed text.
   */
  abstract seal(plain: Buffer, owner: string): string;
  /**
   * Decrypts a stored secret.
   * @param sealed Sealed text.
   * @param owner Who the secret belongs to, as given when it was sealed.
   * @returns The secret bytes.
   * @throws Error if the text was not encrypted with this key and owner, or was tampered with.
   */
  abstract open(sealed: string, owner: string): Buffer;
}
