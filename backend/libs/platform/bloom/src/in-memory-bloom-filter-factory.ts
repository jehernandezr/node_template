import { BloomFilter } from './bloom-filter.ts';
import { BloomFilterFactory } from './bloom-filter-factory.ts';
import type { ResolvedBloomFilterDefinition } from './bloom-filter-definition.ts';
import { InMemoryAsyncBloomFilter } from './in-memory-async-bloom-filter.ts';
import type { RebuildableBloomFilter } from './rebuildable-bloom-filter.ts';

/** Factory of in-process memory filters. */
export class InMemoryBloomFilterFactory extends BloomFilterFactory {
  override create(
    definition: ResolvedBloomFilterDefinition,
  ): RebuildableBloomFilter {
    return new InMemoryAsyncBloomFilter(
      BloomFilter.create({
        expectedItems: definition.expectedItems,
        falsePositiveRate: definition.falsePositiveRate,
      }),
    );
  }
}
