import { InMemoryMetrics } from '@platform/observability/test-utils';
import { Global, Module } from '@nestjs/common';

/** Provides and exports the test metrics port. */
@Global()
@Module({
  providers: [InMemoryMetrics],
  exports: [InMemoryMetrics],
})
export class RecordingMetricsModule {}
