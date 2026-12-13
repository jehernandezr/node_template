import { Global, Module } from '@nestjs/common';
import {
  InMemoryMetrics,
  RecordingLogger,
} from '@platform/observability/test-utils';

/** Provides the logger and metrics doubles that `SchedulingModule` injects. */
@Global()
@Module({
  providers: [RecordingLogger, InMemoryMetrics],
  exports: [RecordingLogger, InMemoryMetrics],
})
export class TestObservabilityModule {}
