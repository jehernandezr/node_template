import { FixedClock, FixedRandomSource } from '@platform/kernel/test-utils';
import {
  SqsDeadLetterRedriver,
  SqsDeliveryProcessor,
  SqsLambdaHandler,
  type SqsLambdaRecord,
  SqsVisibilityExtender,
  AwsErrorTranslator,
  AwsMessagingNames,
} from '@platform/adapters-aws';
import {
  AWS_TEST_SETTINGS,
  FakeSqsClient,
  GenerateReport,
  GetQueueUrlCommand,
  reportsContract,
} from '@platform/adapters-aws/test-utils';

import { MessageDispatcher, topologyFromContracts } from '@platform/messaging';
import {
  EnvelopeBuilder,
  InMemoryProcessedMessageStore,
  TestDispatcherParts,
} from '@platform/messaging/test-utils';
import { RecordingLogger } from '@platform/observability/test-utils';

/**
 * A real `SqsLambdaHandler` of the `reports-work` queue of the AWS test contracts, over a fake SQS client: a report
 * whose id starts with `fail` fails with a transient error and the rest are processed.
 */
export class ReportQueueHandler {
  static readonly QUEUE = 'reports-work';
  static readonly FAILING_PREFIX = 'fail';
  readonly handler: SqsLambdaHandler;

  constructor() {
    const sqs = new FakeSqsClient().on(GetQueueUrlCommand, (input) => ({
      QueueUrl: `https://sqs.local/${input.QueueName}`,
    }));
    const errors = new AwsErrorTranslator();
    const names = new AwsMessagingNames(AWS_TEST_SETTINGS, sqs, errors);
    const logger = new RecordingLogger();
    const topology = topologyFromContracts([reportsContract]);
    const queue = topology.queueFor(ReportQueueHandler.QUEUE);
    if (queue === null) {
      throw new Error(
        `the reports contract has no ${ReportQueueHandler.QUEUE} queue`,
      );
    }
    const dispatcher = new MessageDispatcher(
      {
        clock: new FixedClock(),
        consumer: ReportQueueHandler.QUEUE,
        processed: new InMemoryProcessedMessageStore(),
        topology,
      },
      TestDispatcherParts.with(new FixedRandomSource()),
    );
    dispatcher.register(GenerateReport, (data) => {
      if (data.reportId.startsWith(ReportQueueHandler.FAILING_PREFIX)) {
        throw Object.assign(new Error('database down'), { retryable: true });
      }
    });
    this.handler = new SqsLambdaHandler(
      new SqsDeliveryProcessor(
        sqs,
        names,
        dispatcher,
        queue,
        new SqsDeadLetterRedriver(sqs, names, queue, logger, errors),
        new SqsVisibilityExtender(
          sqs,
          names,
          queue,
          new FixedClock(),
          logger,
          errors,
        ),
        logger,
        errors,
      ),
    );
  }

  /**
   * An SQS record of the queue that asks for a report.
   * @param messageId SQS message id.
   * @param reportId Report to generate; one starting with `fail` fails.
   * @returns The record, as Lambda delivers it.
   */
  record(messageId: string, reportId: string): SqsLambdaRecord {
    return {
      messageId,
      receiptHandle: `rh-${messageId}`,
      body: JSON.stringify(
        EnvelopeBuilder.anEnvelope({
          id: `envelope-${messageId}`,
          type: GenerateReport.type,
          data: { reportId },
        }),
      ),
      attributes: { ApproximateReceiveCount: '1' },
    };
  }
}
