import { Global, Module } from '@nestjs/common';
import { UuidV7IdGenerator } from '../ids/uuid-v7-id-generator.ts';
import { IdGenerator } from '../ids/id-generator.ts';
import { RandomSource } from '../random/random-source.ts';
import { SystemRandomSource } from '../random/system-random-source.ts';
import { Clock } from '../time/clock.ts';
import { SystemClock } from '../time/system-clock.ts';

/**
 * The clock, the randomness and the id generator of the process. It is global and imported once at the root, so every
 * library module and business module injects the same instances and none of them builds its own.
 */
@Global()
@Module({
  providers: [
    { provide: Clock, useFactory: () => new SystemClock() },
    { provide: RandomSource, useFactory: () => new SystemRandomSource() },
    {
      provide: IdGenerator,
      useFactory: (clock: Clock, random: RandomSource) =>
        new UuidV7IdGenerator(clock, random),
      inject: [Clock, RandomSource],
    },
  ],
  exports: [Clock, RandomSource, IdGenerator],
})
export class KernelModule {}
