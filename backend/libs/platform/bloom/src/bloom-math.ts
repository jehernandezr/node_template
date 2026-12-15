import { Hashes } from '@platform/primitives';

/** Hash and position functions of the filter. Changing them changes the serialized format. */
export class BloomMath {
  /** Seed of the hash that picks the partition. It differs from those that pick bit positions. */
  static readonly PARTITION_HASH_SEED = 0x5bd1e995;

  /**
   * Returns the positions of an item with enhanced double hashing:
   * a = h1 mod m, b = h2 mod m, then for i in 0..k-1: pos = a; a = (a + b) mod m; b = (b + i) mod m.
   * h1 is 32-bit FNV-1a and h2 is 32-bit MurmurHash3 (seed 0) over the UTF-8 bytes.
   * @returns `hashes` positions, each in `[0, bits)`.
   * @param item Item to place.
   * @param bits Size of the bit array.
   * @param hashes Number of hash functions.
   * @returns The positions.
   */
  static positions(item: string, bits: number, hashes: number): number[] {
    let a = Hashes.fnv1a32(item) % bits;
    let b = Hashes.murmur3(item) % bits;
    const positions: number[] = [];
    for (let i = 0; i < hashes; i++) {
      positions.push(a);
      a = (a + b) % bits;
      b = (b + i) % bits;
    }
    return positions;
  }

  /**
   * Returns the partition of an item among `partitions`: MurmurHash3 with `PARTITION_HASH_SEED`, modulo the number of partitions.
   * @param item Item to place.
   * @param partitions Number of partitions.
   * @returns The partition.
   */
  static partitionOf(item: string, partitions: number): number {
    return Hashes.murmur3(item, BloomMath.PARTITION_HASH_SEED) % partitions;
  }
}
