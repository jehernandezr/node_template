import { hkdfSync } from 'node:crypto';
import { MediaError } from './errors/media-error.ts';
import { ContentKeys } from './content-keys.ts';
import type { ContentKey } from './media-types.ts';

/**
 * `ContentKeys` that derives each title's key from one master secret with HKDF-SHA256, so nothing is stored and the
 * packager and the key server agree without talking. It serves clear-key and HLS AES-128 playback, and local runs; the
 * master secret lives in the secrets store and never reaches a player.
 */
export class DerivedContentKeys extends ContentKeys {
  private static readonly MIN_SECRET_BYTES = 32;

  /**
   * @param masterSecret The master secret, at least 32 bytes.
   */
  constructor(private readonly masterSecret: Uint8Array) {
    super();
    if (masterSecret.length < DerivedContentKeys.MIN_SECRET_BYTES) {
      throw new Error(
        `the master secret of the content keys has at least ${DerivedContentKeys.MIN_SECRET_BYTES} bytes`,
      );
    }
  }

  /**
   * Derives the key id, the key and the IV of a title.
   * @param contentId The title.
   * @returns Its key, the same for the same title and secret.
   * @throws MediaError `INVALID_MEDIA` for an empty id.
   */
  async keyFor(contentId: string): Promise<ContentKey> {
    if (contentId.length === 0) {
      throw MediaError.invalidMedia('a content key needs a content id');
    }
    return {
      contentId,
      keyId: this.derive(contentId, 'key-id'),
      key: this.derive(contentId, 'key'),
      iv: this.derive(contentId, 'iv'),
    };
  }

  private derive(contentId: string, purpose: string): string {
    return Buffer.from(
      hkdfSync('sha256', this.masterSecret, contentId, `media:${purpose}`, 16),
    ).toString('hex');
  }
}
