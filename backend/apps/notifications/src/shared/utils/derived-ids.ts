import { createHash } from 'node:crypto';

/**
 * Ids derived from another id and a key: a UUIDv7 with the timestamp of the source id and the rest taken from a hash
 * of source and key. The same pair always yields the same id, so a repeated write of it meets the row already
 * stored instead of adding another. Pure utility.
 */
export class DerivedIds {
  private static readonly TIMESTAMP_HEX = 12;

  /**
   * Derives the id of what `key` names under `sourceId`, such as the notice an event creates for a recipient or the
   * delivery of a notification through a channel.
   * @param sourceId UUIDv7 the derived id takes its timestamp from.
   * @param key What tells apart the ids derived from one source.
   * @returns A deterministic UUIDv7.
   */
  static derive(sourceId: string, key: string): string {
    const timestamp = sourceId
      .replace(/-/g, '')
      .slice(0, DerivedIds.TIMESTAMP_HEX);
    const random = createHash('sha256')
      .update(`${sourceId}:${key}`)
      .digest('hex');
    const variant = ((parseInt(random.charAt(3), 16) & 0x3) | 0x8).toString(16);
    const hex = `${timestamp.padStart(DerivedIds.TIMESTAMP_HEX, '0')}7${random.slice(0, 3)}${variant}${random.slice(4, 19)}`;
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
  }
}
