import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto';
import { KeysError } from './errors/keys-error.ts';
import { KeyManagement } from './key-management.ts';
import type { DataKey, KeyContext } from './key-management.ts';

/**
 * Wraps data keys with AES-256-GCM under a root key from the service's config, with the context as associated data.
 * It stands in for KMS in the emulator and the tests; the wrapped form is `iv (12) || tag (16) || key (32)`.
 */
export class LocalKeyManagement extends KeyManagement {
  private static readonly IV_BYTES = 12;
  private static readonly TAG_BYTES = 16;
  private static readonly KEY_BYTES = 32;

  private readonly rootKey: Buffer;

  /**
   * @param secret Root key material of at least 32 characters; its SHA-256 is the AES key.
   * @throws Error at start-up if the secret is shorter than 32 characters.
   */
  constructor(secret: string) {
    super();
    if (secret.length < LocalKeyManagement.KEY_BYTES) {
      throw new Error('the root key needs at least 32 characters');
    }
    this.rootKey = createHash('sha256').update(secret).digest();
  }

  override generateDataKey(context: KeyContext): Promise<DataKey> {
    const plaintext = randomBytes(LocalKeyManagement.KEY_BYTES);
    const iv = randomBytes(LocalKeyManagement.IV_BYTES);
    const cipher = createCipheriv('aes-256-gcm', this.rootKey, iv);
    cipher.setAAD(Buffer.from(KeyManagement.canonical(context)));
    const key = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    return Promise.resolve({
      plaintext,
      wrapped: Buffer.concat([iv, cipher.getAuthTag(), key]),
    });
  }

  override unwrapDataKey(
    wrapped: Buffer,
    context: KeyContext,
  ): Promise<Buffer> {
    const { IV_BYTES, TAG_BYTES, KEY_BYTES } = LocalKeyManagement;
    if (wrapped.length !== IV_BYTES + TAG_BYTES + KEY_BYTES) {
      return Promise.reject(KeysError.unreadableSealedValue());
    }
    try {
      const decipher = createDecipheriv(
        'aes-256-gcm',
        this.rootKey,
        wrapped.subarray(0, IV_BYTES),
      );
      decipher.setAAD(Buffer.from(KeyManagement.canonical(context)));
      decipher.setAuthTag(wrapped.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
      return Promise.resolve(
        Buffer.concat([
          decipher.update(wrapped.subarray(IV_BYTES + TAG_BYTES)),
          decipher.final(),
        ]),
      );
    } catch (error) {
      return Promise.reject(KeysError.unreadableSealedValue(error));
    }
  }
}
