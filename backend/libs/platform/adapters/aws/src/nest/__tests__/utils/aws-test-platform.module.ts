import { FixedClock, FixedRandomSource } from '@platform/kernel/test-utils';
import {
  TestDispatcherParts,
  InMemoryProcessedMessageStore,
} from '@platform/messaging/test-utils';

import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@platform/config/nest';
import { MessageDispatcher } from '@platform/messaging';
import {
  LoggerPort,
  Redactor,
  TraceContextRestorer,
  Tracing,
} from '@platform/observability';
import { AWS_TEST_SETTINGS } from '../../../__tests__/utils/servers/aws-test-settings.ts';
import { TestTopology } from '../../../__tests__/utils/samples/test-topology.ts';
import { RecordingLogger } from '@platform/observability/test-utils';

/**
 * What a real application provides around the adapter: configuration,
 * observability and the message dispatcher. It is global, as in the service.
 */
@Global()
@Module({
  imports: [ConfigModule.forRoot({ env: { ...AWS_TEST_SETTINGS } })],
  providers: [
    { provide: LoggerPort, useValue: new RecordingLogger() },
    {
      provide: TraceContextRestorer,
      useValue: new TraceContextRestorer(new Tracing(new Redactor())),
    },
    {
      provide: MessageDispatcher,
      useValue: new MessageDispatcher(
        {
          clock: new FixedClock(),
          consumer: 'reports-work',
          processed: new InMemoryProcessedMessageStore(),
          topology: TestTopology.topology,
        },
        TestDispatcherParts.with(new FixedRandomSource()),
      ),
    },
  ],
  exports: [LoggerPort, TraceContextRestorer, MessageDispatcher],
})
export class AwsTestPlatformModule {}
