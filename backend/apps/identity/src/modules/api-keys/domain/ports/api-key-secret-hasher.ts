/** Stored fingerprint of the secret: HMAC with `IDENTITY_API_KEY_PEPPER` of the SHA-256 the services compute. */
export abstract class ApiKeySecretHasher {
  /**
   * Computes the stored HMAC of a secret's SHA-256.
   * @param secretSha256 SHA-256 of the secret.
   * @returns The HMAC to store.
   */
  abstract hmac(secretSha256: string): string;
  /**
   * Compares a secret's SHA-256 with a stored HMAC in constant time.
   * @param secretSha256 SHA-256 of the secret.
   * @param hmac Stored HMAC.
   * @returns `true` when they match.
   */
  abstract matches(secretSha256: string, hmac: string): boolean;
}
