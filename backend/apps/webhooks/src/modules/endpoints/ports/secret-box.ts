/** Endpoint a sealed secret belongs to: opening it requires the same tenant and endpoint. */
export interface SecretOwner {
  readonly tenantId: string;
  readonly endpointId: string;
}

/**
 * Encrypts the signing secrets the service needs to read again to sign. Each secret is bound to its tenant and
 * endpoint: a sealed secret copied to another endpoint's row does not open.
 */
export abstract class SecretBox {
  /**
   * Encrypts a secret to store it.
   * @param plain Secret.
   * @param owner Endpoint the secret belongs to.
   * @returns The sealed text.
   */
  abstract seal(plain: string, owner: SecretOwner): Promise<string>;

  /**
   * Decrypts a stored secret.
   * @param sealed Sealed text.
   * @param owner Endpoint the secret belongs to, as given when it was sealed.
   * @returns The secret.
   * @throws KeysError (`PLATFORM.KEYS.UNREADABLE_SEALED_VALUE`) if the text was not sealed for this owner or was altered.
   */
  abstract open(sealed: string, owner: SecretOwner): Promise<string>;
}
