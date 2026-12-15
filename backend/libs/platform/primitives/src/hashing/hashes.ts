/** Fast hashes that are stable across processes. */
export class Hashes {
  private static readonly FNV_OFFSET_BASIS_32 = 0x811c9dc5;
  private static readonly FNV_PRIME_32 = 0x01000193;
  private static readonly encoder = new TextEncoder();

  /**
   * 32-bit FNV-1a over the UTF-8 bytes of `input` (or over the given bytes).
   * Not cryptographic: not suitable for idempotency keys or anything that
   * an attacker can force to collide.
   * @returns Unsigned integer in `[0, 2^32)`.
   * @param input Text or bytes.
   */
  static fnv1a32(input: string | Uint8Array): number {
    const bytes =
      typeof input === 'string' ? Hashes.encoder.encode(input) : input;
    let hash = Hashes.FNV_OFFSET_BASIS_32;
    for (const byte of bytes) {
      hash ^= byte;
      hash = Math.imul(hash, Hashes.FNV_PRIME_32);
    }
    return hash >>> 0;
  }

  /**
   * Returns 32-bit FNV-1a as 8 lowercase hexadecimal characters.
   * @param input Text or bytes.
   * @returns The hex hash.
   */
  static fnv1a32Hex(input: string | Uint8Array): string {
    return Hashes.fnv1a32(input).toString(16).padStart(8, '0');
  }

  /**
   * MurmurHash3 (x86, 32 bits) over the UTF-8 bytes of `input`.
   * @param input Text to hash.
   * @param seed Unsigned 32-bit seed; defaults to 0.
   * @returns Unsigned integer in `[0, 2^32)`.
   */
  static murmur3(input: string, seed = 0): number {
    const bytes = Hashes.encoder.encode(input);
    const length = bytes.length;
    const c1 = 0xcc9e2d51;
    const c2 = 0x1b873593;
    let hash = seed >>> 0;

    const blocks = Math.floor(length / 4);
    for (let i = 0; i < blocks; i++) {
      const offset = i * 4;
      let k =
        bytes[offset] |
        (bytes[offset + 1] << 8) |
        (bytes[offset + 2] << 16) |
        (bytes[offset + 3] << 24);
      k = Math.imul(k, c1);
      k = (k << 15) | (k >>> 17);
      k = Math.imul(k, c2);
      hash ^= k;
      hash = (hash << 13) | (hash >>> 19);
      hash = (Math.imul(hash, 5) + 0xe6546b64) | 0;
    }

    const tail = blocks * 4;
    const remaining = length & 3;
    let k1 = 0;
    if (remaining >= 3) {
      k1 ^= bytes[tail + 2] << 16;
    }
    if (remaining >= 2) {
      k1 ^= bytes[tail + 1] << 8;
    }
    if (remaining >= 1) {
      k1 ^= bytes[tail];
      k1 = Math.imul(k1, c1);
      k1 = (k1 << 15) | (k1 >>> 17);
      k1 = Math.imul(k1, c2);
      hash ^= k1;
    }

    return Hashes.mix32(hash ^ length);
  }

  /**
   * The MurmurHash3 finalizer: spreads the bits of a 32-bit hash so close inputs land far apart.
   * @param hash 32-bit hash.
   * @returns Unsigned integer in `[0, 2^32)`.
   */
  static mix32(hash: number): number {
    let mixed = hash;
    mixed ^= mixed >>> 16;
    mixed = Math.imul(mixed, 0x85ebca6b);
    mixed ^= mixed >>> 13;
    mixed = Math.imul(mixed, 0xc2b2ae35);
    mixed ^= mixed >>> 16;
    return mixed >>> 0;
  }
}
