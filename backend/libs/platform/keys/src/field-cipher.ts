import type { Clock } from '@platform/kernel';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { KeysError } from './errors/keys-error.ts';
import { KeyManagement } from './key-management.ts';
import type { KeyContext } from './key-management.ts';

/**
 * Encrypts single fields (an identity number, a document reference) with envelope encryption: AES-256-GCM under a
 * data key that `KeyManagement` issues for the context, usually `{ tenant, purpose }`. The sealed value carries the
 * wrapped key, so it opens only with the same context and the root key. A data key is reused for `REUSE_MS`, and an
 * unwrapped one is kept as long, so the key service is not called for every field.
 *
 * The sealed form is `k1.<wrapped key>.<iv>.<ciphertext and tag>`, each part in base64url.
 */
export class FieldCipher {
  /** How long a data key encrypts new values, and how long an unwrapped one stays in memory. */
  static readonly REUSE_MS = 5 * 60_000;
  /** Most data keys kept in each cache; the oldest goes first. */
  static readonly MAX_CACHED = 1_000;

  private static readonly VERSION = 'k1';
  private static readonly IV_BYTES = 12;
  private static readonly TAG_BYTES = 16;

  private readonly sealing = new Map<string, CachedKey<SealingKey>>();
  private readonly opening = new Map<string, CachedKey<Buffer>>();

  constructor(
    private readonly keys: KeyManagement,
    private readonly clock: Clock,
  ) {}

  /**
   * Encrypts a value under the context.
   * @param plaintext Value to encrypt.
   * @param context Context the value belongs to.
   * @returns The sealed value.
   */
  async seal(plaintext: string, context: KeyContext): Promise<string> {
    const canonical = KeyManagement.canonical(context);
    const key = await this.cached(this.sealing, canonical, async () => {
      const issued = await this.keys.generateDataKey(context);
      return {
        plaintext: issued.plaintext,
        wrapped: issued.wrapped.toString('base64url'),
      };
    });
    const iv = randomBytes(FieldCipher.IV_BYTES);
    const cipher = createCipheriv('aes-256-gcm', key.plaintext, iv);
    cipher.setAAD(Buffer.from(canonical));
    const body = Buffer.concat([
      cipher.update(plaintext, 'utf8'),
      cipher.final(),
      cipher.getAuthTag(),
    ]);
    return [
      FieldCipher.VERSION,
      key.wrapped,
      iv.toString('base64url'),
      body.toString('base64url'),
    ].join('.');
  }

  /**
   * Decrypts a value sealed under the same context.
   * @param sealed Sealed value.
   * @param context Context the value was sealed with.
   * @returns The value.
   * @throws KeysError (`PLATFORM.KEYS.UNREADABLE_SEALED_VALUE`) if the value is malformed, altered or of another context.
   */
  async open(sealed: string, context: KeyContext): Promise<string> {
    const [version, wrapped, iv, body, ...rest] = sealed.split('.');
    if (
      version !== FieldCipher.VERSION ||
      !wrapped ||
      !iv ||
      !body ||
      rest.length > 0
    ) {
      throw KeysError.unreadableSealedValue();
    }
    const canonical = KeyManagement.canonical(context);
    const key = await this.cached(this.opening, `${canonical}|${wrapped}`, () =>
      this.keys.unwrapDataKey(Buffer.from(wrapped, 'base64url'), context),
    );
    const bytes = Buffer.from(body, 'base64url');
    try {
      const decipher = createDecipheriv(
        'aes-256-gcm',
        key,
        Buffer.from(iv, 'base64url'),
      );
      decipher.setAAD(Buffer.from(canonical));
      decipher.setAuthTag(bytes.subarray(bytes.length - FieldCipher.TAG_BYTES));
      return Buffer.concat([
        decipher.update(
          bytes.subarray(0, bytes.length - FieldCipher.TAG_BYTES),
        ),
        decipher.final(),
      ]).toString('utf8');
    } catch (error) {
      throw KeysError.unreadableSealedValue(error);
    }
  }

  private async cached<T>(
    cache: Map<string, CachedKey<T>>,
    id: string,
    load: () => Promise<T>,
  ): Promise<T> {
    const now = this.clock.now().getTime();
    const hit = cache.get(id);
    if (hit !== undefined && hit.until > now) {
      return hit.value;
    }
    cache.delete(id);
    const value = load();
    cache.set(id, { value, until: now + FieldCipher.REUSE_MS });
    if (cache.size > FieldCipher.MAX_CACHED) {
      cache.delete(cache.keys().next().value ?? id);
    }
    try {
      return await value;
    } catch (error) {
      if (cache.get(id)?.value === value) {
        cache.delete(id);
      }
      throw error;
    }
  }
}

interface SealingKey {
  readonly plaintext: Buffer;
  readonly wrapped: string;
}

interface CachedKey<T> {
  readonly value: Promise<T>;
  readonly until: number;
}
