import { Global, Module } from '@nestjs/common';
import { FakeRateLimiter } from '../../../__tests__/utils/fake-rate-limiter.ts';
import { RecordingMetricsPort } from '../../../__tests__/utils/recording-metrics-port.ts';
import { RecordingLogger } from '@platform/observability/test-utils';

/** Provides and exports the test doubles the module receives as extras. */
@Global()
@Module({
  providers: [
    { provide: FakeRateLimiter, useFactory: () => new FakeRateLimiter() },
    RecordingMetricsPort,
    RecordingLogger,
  ],
  exports: [FakeRateLimiter, RecordingMetricsPort, RecordingLogger],
})
export class RateLimitTestModule {}
