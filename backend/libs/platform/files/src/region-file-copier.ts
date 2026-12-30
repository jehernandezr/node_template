import { InvalidFileRequestError } from './errors/invalid-file-request.error.ts';

/**
 * Copies a tenant's objects between the storages of two regions, for a tenant that moves to another region: its rows
 * travel with the tenant move and its bytes travel through this port. An adapter wraps provider failures in
 * `FileStorageFailedError`.
 */
export abstract class RegionFileCopier {
  /**
   * Copies every object under a prefix from this region's storage to another region's. An object already there with
   * the same size is skipped, so a copy that stopped halfway resumes where it was.
   * @param prefix Key prefix, ending in `/`.
   * @param targetRegion Region code of the storage to copy to.
   * @returns How many objects were copied.
   * @throws InvalidFileRequestError when the prefix does not end in `/` or no storage is known for the region.
   */
  abstract copy(prefix: string, targetRegion: string): Promise<number>;

  /**
   * Deletes every object under a prefix in a region's storage, this region's or another's, except the kept keys.
   * @param prefix Key prefix, ending in `/`.
   * @param region Region code of the storage, or `null` for this region's.
   * @param keep Keys left in place, such as objects under a compliance lock.
   * @returns How many objects were deleted.
   * @throws InvalidFileRequestError when the prefix does not end in `/` or no storage is known for the region.
   */
  abstract remove(
    prefix: string,
    region: string | null,
    keep?: ReadonlySet<string>,
  ): Promise<number>;

  /**
   * Checks a prefix before it reaches a storage.
   * @param prefix Key prefix.
   * @returns The same prefix.
   * @throws InvalidFileRequestError when it does not end in `/`.
   */
  protected static prefix(prefix: string): string {
    if (!prefix.endsWith('/') || prefix.length < 2) {
      throw new InvalidFileRequestError(
        'a region copy takes a key prefix that ends in /',
      );
    }
    return prefix;
  }
}
