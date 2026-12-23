import { createHmac, hkdfSync } from 'node:crypto';
import { KeyManagement, type KeyContext } from './key-management.ts';

/**
 * Makes an encrypted field searchable by equality: the index of a value is an HMAC-SHA256 under a key of the tenant
 * and the field, stored next to the sealed value, and a search computes the index of what it looks for. The values are
 * normalized first (Unicode NFKC, trimmed, single spaces, lower case), so "ANA@X.CO " finds "ana@x.co"; a caller strips
 * what else does not count, such as the dots of an identity number. The index key is one data key of the service,
 * kept wrapped by `KeyManagement` in its config, and each tenant and field gets its own key derived with HKDF, so the
 * same value has different indexes in two tenants. The index leaks only equality, and it is truncated to 16 bytes.
 */
export class BlindIndex {
  static readonly BYTES = 16;
  private static readonly MIN_KEY_BYTES = 32;
  private readonly derived = new Map<string, Buffer>();

  private constructor(private readonly indexKey: Buffer) {
    if (indexKey.length < BlindIndex.MIN_KEY_BYTES) {
      throw new Error(
        `the blind index key has at least ${BlindIndex.MIN_KEY_BYTES} bytes`,
      );
    }
  }

  /**
   * Creates a new index key for a service, to store wrapped in its config once.
   * @param keys The service's key management.
   * @param context Context the key is bound to, such as `{ purpose: 'blind-index' }`.
   * @returns The wrapped key, in base64url.
   */
  static async newWrappedKey(
    keys: KeyManagement,
    context: KeyContext,
  ): Promise<string> {
    const key = await keys.generateDataKey(context);
    return key.wrapped.toString('base64url');
  }

  /**
   * Opens the index of a service from its wrapped key, at start-up.
   * @param keys The service's key management.
   * @param wrappedKey The wrapped key `newWrappedKey` gave, in base64url.
   * @param context The context it was created with.
   * @returns The index.
   * @throws KeysError `UNREADABLE_SEALED_VALUE` when the key or the context is not the one it was created with.
   */
  static async open(
    keys: KeyManagement,
    wrappedKey: string,
    context: KeyContext,
  ): Promise<BlindIndex> {
    return new BlindIndex(
      await keys.unwrapDataKey(Buffer.from(wrappedKey, 'base64url'), context),
    );
  }

  /**
   * Builds an index over a key held in plain, for tests.
   * @param indexKey At least 32 bytes.
   * @returns The index.
   */
  static fromKey(indexKey: Uint8Array): BlindIndex {
    return new BlindIndex(Buffer.from(indexKey));
  }

  /**
   * Gives the index of a value of a field in a tenant.
   * @param value The value, as written.
   * @param field The field, such as `identity-number`.
   * @param tenantId The tenant the row belongs to.
   * @returns The index in base64url, the same for the same normalized value, field and tenant.
   */
  of(value: string, field: string, tenantId: string): string {
    const normalized = value
      .normalize('NFKC')
      .trim()
      .replace(/\s+/gu, ' ')
      .toLowerCase();
    return createHmac('sha256', this.keyOf(field, tenantId))
      .update(normalized)
      .digest()
      .subarray(0, BlindIndex.BYTES)
      .toString('base64url');
  }

  private keyOf(field: string, tenantId: string): Buffer {
    const name = KeyManagement.canonical({ field, tenant: tenantId });
    let key = this.derived.get(name);
    if (key === undefined) {
      key = Buffer.from(
        hkdfSync('sha256', this.indexKey, name, 'blind-index', 32),
      );
      this.derived.set(name, key);
    }
    return key;
  }
}
