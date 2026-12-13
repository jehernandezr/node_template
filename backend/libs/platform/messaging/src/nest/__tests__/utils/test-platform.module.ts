import { InMemoryTransactionManager } from '@platform/kernel/test-utils';
import { Global, Module } from '@nestjs/common';
import { TransactionManager } from '@platform/kernel';
import {
  LoggerPort,
  MetricsPort,
  NoopMetrics,
  Redactor,
  TraceContextRestorer,
  Tracing,
} from '@platform/observability';
import { FailureClassifier } from '@platform/primitives';
import {
  InMemoryOutboxStore,
  InMemoryProcessedMessageStore,
  RecordingEnvelopePublisher,
} from '../../../__tests__/utils/index.ts';
import { RecordingLogger } from '@platform/observability/test-utils';

/**
 * Adapters and services that, in an application, provide observability and the
 * stores. They are global, as they would be in the real service.
 */
@Global()
@Module({
  providers: [
    { provide: Tracing, useFactory: () => new Tracing(new Redactor()) },
    {
      provide: TraceContextRestorer,
      useFactory: (tracing: Tracing) => new TraceContextRestorer(tracing),
      inject: [Tracing],
    },
    { provide: FailureClassifier, useFactory: () => new FailureClassifier() },
    { provide: MetricsPort, useFactory: () => new NoopMetrics() },
    RecordingLogger,
    { provide: LoggerPort, useExisting: RecordingLogger },
    InMemoryTransactionManager,
    { provide: TransactionManager, useExisting: InMemoryTransactionManager },
    {
      provide: InMemoryOutboxStore,
      useFactory: (transactions: TransactionManager) =>
        new InMemoryOutboxStore({ transactions }),
      inject: [TransactionManager],
    },
    {
      provide: InMemoryProcessedMessageStore,
      useFactory: () => new InMemoryProcessedMessageStore(),
    },
    {
      provide: RecordingEnvelopePublisher,
      useFactory: () => new RecordingEnvelopePublisher(),
    },
  ],
  exports: [
    Tracing,
    TraceContextRestorer,
    FailureClassifier,
    MetricsPort,
    RecordingLogger,
    LoggerPort,
    TransactionManager,
    InMemoryTransactionManager,
    InMemoryOutboxStore,
    InMemoryProcessedMessageStore,
    RecordingEnvelopePublisher,
  ],
})
export class TestPlatformModule {}
