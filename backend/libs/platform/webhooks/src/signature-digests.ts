import { createHmac, timingSafeEqual } from 'node:crypto';

/** HMAC-SHA256 digests and their comparison in constant time. */
export class SignatureDigests {
  /**
   * Computes the HMAC-SHA256 of the content.
   * @param key Secret key bytes.
   * @param parts Content, concatenated in order.
   * @returns The digest.
   */
  static hmacSha256(
    key: Uint8Array,
    parts: readonly (string | Uint8Array)[],
  ): Buffer {
    const hmac = createHmac('sha256', key);
    for (const part of parts) hmac.update(part);
    return hmac.digest();
  }

  /**
   * Compares two digests without leaking where they differ.
   * @param expected Digest computed here.
   * @param received Digest the sender sent.
   * @returns Whether they are equal.
   */
  static equal(expected: Uint8Array, received: Uint8Array): boolean {
    return (
      expected.length === received.length && timingSafeEqual(expected, received)
    );
  }
}
