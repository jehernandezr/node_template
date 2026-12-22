/** Pairs that bind a data key to its use, such as the tenant and the purpose. Every value must match to unwrap. */
export type KeyContext = Readonly<Record<string, string>>;

/** A fresh data key and the same key wrapped by the root key. */
export interface DataKey {
  /** The 32-byte key; it never leaves the process. */
  readonly plaintext: Buffer;
  /** The key wrapped by the root key, stored next to what it encrypts. */
  readonly wrapped: Buffer;
}

/**
 * Issues and unwraps data keys under a root key that never leaves the key service: AWS KMS in the cloud
 * (`KmsKeyManagement`), a key from the service's config locally (`LocalKeyManagement`). The context is authenticated:
 * a key wrapped for one tenant does not unwrap for another.
 */
export abstract class KeyManagement {
  /**
   * Generates a 256-bit data key bound to the context.
   * @param context Context of the key.
   * @returns The key and its wrapped form.
   */
  abstract generateDataKey(context: KeyContext): Promise<DataKey>;

  /**
   * Unwraps a data key with the context it was generated with.
   * @param wrapped Wrapped key.
   * @param context Context of the key.
   * @returns The 32-byte key.
   * @throws KeysError (`PLATFORM.KEYS.UNREADABLE_SEALED_VALUE`) if the key is altered or the context differs.
   */
  abstract unwrapDataKey(wrapped: Buffer, context: KeyContext): Promise<Buffer>;

  /**
   * The context as a stable string, its pairs sorted by name.
   * @param context Context of a key.
   * @returns The canonical JSON of the context.
   */
  static canonical(context: KeyContext): string {
    return JSON.stringify(
      Object.entries(context).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
    );
  }
}
