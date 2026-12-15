import { Hashes } from '@platform/primitives';
import { BloomMath } from '../bloom-math.ts';

describe('BloomMath.positions', () => {
  it('pins the exact bit positions for a fixed input and parameters', () => {
    expect(BloomMath.positions('pinned-item', 1000, 5)).toEqual([
      5, 568, 131, 695, 261,
    ]);
    expect(BloomMath.positions('pinned-item', 1_000_000, 7)).toEqual([
      900005, 991568, 83131, 174695, 266261, 357830, 449403,
    ]);
  });

  it('returns exactly k positions inside [0, m)', () => {
    const positions = BloomMath.positions('any', 97, 32);
    expect(positions).toHaveLength(32);
    expect(positions.every((position) => position >= 0 && position < 97)).toBe(
      true,
    );
  });
});

describe('BloomMath.partitionOf', () => {
  it.each(['alpha', 'beta', 'gamma-42'])(
    'returns a stable index inside the range for %p',
    (item) => {
      const index = BloomMath.partitionOf(item, 7);
      expect(index).toBeGreaterThanOrEqual(0);
      expect(index).toBeLessThan(7);
      expect(BloomMath.partitionOf(item, 7)).toBe(index);
    },
  );

  it('uses the partition seed, not the bit position seed', () => {
    expect(BloomMath.partitionOf('seeded', 1_000_000)).toBe(
      Hashes.murmur3('seeded', BloomMath.PARTITION_HASH_SEED) % 1_000_000,
    );
  });
});
