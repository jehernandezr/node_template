import type { ContentKey } from './media-types.ts';

/**
 * Port to the DRM key exchange (SPEKE): the packager asks it for the key of a title, and the license or key server
 * gives the same key to the players it authorizes. A commercial DRM service adds the Widevine, FairPlay and PlayReady
 * licenses on top.
 */
export abstract class ContentKeys {
  /**
   * Gives the key of a title, the same one every time it is asked.
   * @param contentId The title, such as a film or an episode.
   * @returns Its key id, key and IV.
   * @throws MediaError `INVALID_MEDIA` for an empty id, `PROVIDER_UNAVAILABLE`.
   */
  abstract keyFor(contentId: string): Promise<ContentKey>;
}
