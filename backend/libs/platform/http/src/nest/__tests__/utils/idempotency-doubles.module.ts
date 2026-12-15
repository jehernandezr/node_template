import { Global, Module } from '@nestjs/common';
import { Clock, IdempotencyStore, IdGenerator } from '@platform/kernel';
import { InMemoryIdempotencyStore } from '@platform/primitives';

/** Global in-memory `IdempotencyStore` for the test app, as the local runtime provides it. */
@Global()
@Module({
  providers: [
    {
      provide: IdempotencyStore,
      useFactory: (clock: Clock, ids: IdGenerator) =>
        new InMemoryIdempotencyStore(clock, ids),
      inject: [Clock, IdGenerator],
    },
  ],
  exports: [IdempotencyStore],
})
export class IdempotencyDoublesModule {}
