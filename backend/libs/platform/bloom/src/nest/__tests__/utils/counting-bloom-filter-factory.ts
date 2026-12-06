import { BloomFilterFactory } from '../../../bloom-filter-factory.ts';
import type { ResolvedBloomFilterDefinition } from '../../../bloom-filter-definition.ts';
import { InMemoryBloomFilterFactory } from '../../../in-memory-bloom-filter-factory.ts';
import type { RebuildableBloomFilter } from '../../../rebuildable-bloom-filter.ts';

/** Test factory that counts the created filters and delegates to the in-memory one. */
export class CountingBloomFilterFactory extends BloomFilterFactory {
  created = 0;
  private readonly delegate = new InMemoryBloomFilterFactory();

  override create(
    definition: ResolvedBloomFilterDefinition,
  ): RebuildableBloomFilter {
    this.created += 1;
    return this.delegate.create(definition);
  }
}
