import type { Abstract, Provider, Type } from '@nestjs/common';
import { BloomFilterAssembler } from '../bloom-filter-assembler.ts';
import { BloomFilterFactory } from '../bloom-filter-factory.ts';
import { InMemoryBloomFilterFactory } from '../in-memory-bloom-filter-factory.ts';
import { BLOOM_OPTIONS } from './bloom-tokens.ts';
import type {
  BloomModuleExtras,
  BloomModuleOptions,
} from './bloom-module-options.ts';

/** Providers of the bloom root module and those it exports. */
export class BloomProviders {
  /**
   * Builds the providers of the filter factory with its adapters.
   * @param extras Filter factory adapter.
   * @returns The providers.
   */
  static build(extras: BloomModuleExtras): Provider[] {
    return [
      {
        provide: InMemoryBloomFilterFactory,
        useFactory: () => new InMemoryBloomFilterFactory(),
      },
      {
        provide: BloomFilterFactory,
        useExisting: extras.factory ?? InMemoryBloomFilterFactory,
      },
      {
        provide: BloomFilterAssembler,
        useFactory: (
          factory: BloomFilterFactory,
          options: BloomModuleOptions,
        ) => new BloomFilterAssembler(factory, options.maxPartitionBits),
        inject: [BloomFilterFactory, BLOOM_OPTIONS],
      },
    ];
  }

  /**
   * Lists the tokens the bloom module exports.
   * @returns The tokens.
   */
  static exports(): Array<Abstract<unknown> | Type<unknown>> {
    return [BloomFilterAssembler, BloomFilterFactory];
  }
}
