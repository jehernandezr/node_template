import { Global, Module } from '@nestjs/common';
import { FakeRateLimiter } from '../../../__tests__/utils/fake-rate-limiter.ts';
import {
  InMemoryMetrics,
  RecordingLogger,
} from '@platform/observability/test-utils';

/** Provides and exports the test doubles the module receives as extras. */
@Global()
@Module({
  providers: [
    { provide: FakeRateLimiter, useFactory: () => new FakeRateLimiter() },
    InMemoryMetrics,
    RecordingLogger,
  ],
  exports: [FakeRateLimiter, InMemoryMetrics, RecordingLogger],
})
export class RateLimitTestModule {}
