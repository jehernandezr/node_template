import { BloomFilterAssembler } from '../bloom-filter-assembler.ts';
import { BloomDefinitionResolver } from '../bloom-definition-resolver.ts';
import { InMemoryBloomFilterFactory } from '../in-memory-bloom-filter-factory.ts';
import { InMemoryAsyncBloomFilter } from '../in-memory-async-bloom-filter.ts';
import { PartitionedBloomFilter } from '../partitioned-bloom-filter.ts';

const definition = BloomDefinitionResolver.resolve({
  name: 'users.emails',
  expectedItems: 10_000,
  rebuildCron: '0 3 * * *',
});

describe('BloomFilterAssembler', () => {
  it('builds one filter when it fits in one partition', () => {
    const filter = new BloomFilterAssembler(
      new InMemoryBloomFilterFactory(),
    ).assemble(definition);
    expect(filter).toBeInstanceOf(InMemoryAsyncBloomFilter);
  });

  it('builds a partitioned filter with the partitions the budget needs', () => {
    const filter = new BloomFilterAssembler(
      new InMemoryBloomFilterFactory(),
      1_024,
    ).assemble(definition);
    expect(filter).toBeInstanceOf(PartitionedBloomFilter);
    expect(filter).toMatchObject({ size: 94 });
  });
});
