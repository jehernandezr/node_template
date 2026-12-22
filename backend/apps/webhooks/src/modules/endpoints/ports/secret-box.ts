/**
 * Encrypts the signing secrets the service needs to read again to sign. Each secret is bound to its endpoint: a
 * sealed secret copied to another endpoint's row does not open.
 */
export abstract class SecretBox {
  /**
   * Encrypts a secret to store it.
   * @param plain Secret.
   * @param owner Endpoint the secret belongs to; opening it requires the same value.
   * @returns The sealed text.
   */
  abstract seal(plain: string, owner: string): string;

  /**
   * Decrypts a stored secret.
   * @param sealed Sealed text.
   * @param owner Endpoint the secret belongs to, as given when it was sealed.
   * @returns The secret.
   * @throws Error if the text was not sealed with this key and owner, or was tampered with.
   */
  abstract open(sealed: string, owner: string): string;
}
