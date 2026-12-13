import { Global, Module } from '@nestjs/common';
import { RecordingMetrics } from '../../../__tests__/utils/index.ts';
import { RecordingLogger } from '@platform/observability/test-utils';

/** Provides the logger and metrics doubles that `SchedulingModule` injects. */
@Global()
@Module({
  providers: [RecordingLogger, RecordingMetrics],
  exports: [RecordingLogger, RecordingMetrics],
})
export class TestObservabilityModule {}
