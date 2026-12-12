import { Global, Module } from '@nestjs/common';
import {
  Clock,
  IdGenerator,
  RandomSource,
  SystemClock,
  SystemRandomSource,
  UuidV7IdGenerator,
} from '@platform/kernel';
import {
  Redactor,
  RequestContextStore,
  TraceContextRestorer,
  Tracing,
} from '@platform/observability';
import { FailureClassifier } from '@platform/primitives';
import { ResilienceModule } from '@platform/resilience/nest';
import { InMemoryProcessedRpcStore } from '../../../__tests__/utils/in-memory-processed-rpc-store.ts';

/**
 * What `InternalApiModule` expects from the service, without real configuration or
 * telemetry: clock, ids, traces, the request context, the failure classifier and `ResilienceRegistry`. It is imported in
 * module tests together with `InternalApiModule.forRoot`, with
 * `InMemoryProcessedRpcStore` as `processedStore`.
 */
@Global()
@Module({
  imports: [ResilienceModule.forRoot()],
  providers: [
    { provide: Clock, useFactory: () => new SystemClock() },
    { provide: RandomSource, useFactory: () => new SystemRandomSource() },
    {
      provide: IdGenerator,
      useFactory: (clock: Clock, random: RandomSource) =>
        new UuidV7IdGenerator(clock, random),
      inject: [Clock, RandomSource],
    },
    {
      provide: Tracing,
      useFactory: () => new Tracing(new Redactor()),
    },
    {
      provide: TraceContextRestorer,
      useFactory: (tracing: Tracing) => new TraceContextRestorer(tracing),
      inject: [Tracing],
    },
    {
      provide: RequestContextStore,
      useFactory: (tracing: Tracing) => new RequestContextStore(tracing),
      inject: [Tracing],
    },
    { provide: FailureClassifier, useFactory: () => new FailureClassifier() },
    {
      provide: InMemoryProcessedRpcStore,
      useFactory: (clock: Clock, ids: IdGenerator) =>
        new InMemoryProcessedRpcStore(clock, ids),
      inject: [Clock, IdGenerator],
    },
  ],
  exports: [
    Clock,
    RandomSource,
    IdGenerator,
    Tracing,
    TraceContextRestorer,
    RequestContextStore,
    FailureClassifier,
    InMemoryProcessedRpcStore,
  ],
})
export class InternalApiPlatformTestingModule {}
