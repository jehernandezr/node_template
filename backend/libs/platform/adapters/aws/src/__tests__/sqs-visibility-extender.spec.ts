import { FixedClock } from '@platform/kernel/test-utils';
import {
  ChangeMessageVisibilityBatchCommand,
  GetQueueUrlCommand,
} from '@aws-sdk/client-sqs';
import { LogLevel } from '@platform/observability';
import { AwsErrorTranslator } from '../aws-error-translator.ts';
import { AwsMessagingNames } from '../aws-messaging-names.ts';
import type { SqsDelivery } from '../sqs-delivery.ts';
import { SqsVisibilityExtender } from '../sqs-visibility-extender.ts';
import { AWS_TEST_SETTINGS } from './utils/servers/aws-test-settings.ts';
import { FakeSqsClient } from './utils/doubles/fake-sqs-client.ts';
import { TestTopology } from './utils/samples/test-topology.ts';
import { RecordingLogger } from '@platform/observability/test-utils';

const QUEUE = TestTopology.queue('reports-work');
const BEAT_MS = (QUEUE.visibilityTimeoutSeconds * 1_000) / 2;

function delivery(messageId: string): SqsDelivery {
  return {
    messageId,
    receiptHandle: `rh-${messageId}`,
    body: '{}',
    receiveCount: 1,
  };
}

function setup() {
  const sqs = new FakeSqsClient().on(GetQueueUrlCommand, (input) => ({
    QueueUrl: `https://sqs.local/${input.QueueName}`,
  }));
  const errors = new AwsErrorTranslator();
  const logger = new RecordingLogger();
  const extender = new SqsVisibilityExtender(
    sqs,
    new AwsMessagingNames(AWS_TEST_SETTINGS, sqs, errors),
    QUEUE,
    new FixedClock(),
    logger,
    errors,
  );
  const extended = (): string[][] =>
    sqs
      .sentOf(ChangeMessageVisibilityBatchCommand)
      .map((command) =>
        (
          (command.input as ChangeMessageVisibilityBatchCommand['input'])
            .Entries ?? []
        ).map((entry) => `${entry.ReceiptHandle}:${entry.VisibilityTimeout}`),
      );
  return { sqs, extender, logger, extended };
}

describe('SqsVisibilityExtender', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('extends the unsettled deliveries to a whole visibility timeout every half of it', async () => {
    const { extender, extended } = setup();
    const a = delivery('a');
    const b = delivery('b');

    await extender.extendWhile([a, b], async (lease) => {
      await jest.advanceTimersByTimeAsync(BEAT_MS);
      await lease.settle(a);
      await jest.advanceTimersByTimeAsync(BEAT_MS);
    });

    expect(extended()).toEqual([
      [
        `rh-a:${QUEUE.visibilityTimeoutSeconds}`,
        `rh-b:${QUEUE.visibilityTimeoutSeconds}`,
      ],
      [`rh-b:${QUEUE.visibilityTimeoutSeconds}`],
    ]);
  });

  it('extends nothing for a batch that ends within half a timeout, and leaves no timer behind', async () => {
    const { extender, extended } = setup();

    const result = await extender.extendWhile([delivery('a')], () =>
      Promise.resolve('done'),
    );
    await jest.advanceTimersByTimeAsync(BEAT_MS * 4);

    expect(result).toBe('done');
    expect(extended()).toEqual([]);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('extends a batch larger than ten in requests of up to ten', async () => {
    const { extender, extended } = setup();
    const deliveries = Array.from({ length: 12 }, (_, index) =>
      delivery(String(index)),
    );

    await extender.extendWhile(deliveries, async () => {
      await jest.advanceTimersByTimeAsync(BEAT_MS);
    });

    expect(extended().map((entries) => entries.length)).toEqual([10, 2]);
  });

  it('logs a failed extension and tries again on the next beat', async () => {
    const { sqs, extender, extended, logger } = setup();
    sqs.once(ChangeMessageVisibilityBatchCommand, () => {
      throw Object.assign(new Error('throttled'), {
        name: 'ThrottlingException',
      });
    });

    await extender.extendWhile([delivery('a')], async () => {
      await jest.advanceTimersByTimeAsync(BEAT_MS * 2);
    });

    expect(extended()).toHaveLength(2);
    expect(
      logger.entries
        .filter((line) => line.level === LogLevel.Warn)
        .map((line) => line.message),
    ).toEqual(['could not extend message visibility']);
  });

  it('logs each entry SQS could not extend', async () => {
    const { sqs, extender, logger } = setup();
    sqs.on(ChangeMessageVisibilityBatchCommand, () => ({
      Failed: [{ Id: '0', Code: 'ReceiptHandleIsInvalid', SenderFault: true }],
    }));

    await extender.extendWhile([delivery('a')], async () => {
      await jest.advanceTimersByTimeAsync(BEAT_MS);
    });

    expect(logger.entries).toEqual([
      expect.objectContaining({
        level: LogLevel.Warn,
        fields: expect.objectContaining({
          message_id: 'a',
          error_code: 'ReceiptHandleIsInvalid',
        }) as unknown,
      }),
    ]);
  });

  it('settles a delivery only after the extension under way has finished', async () => {
    const { sqs, extender } = setup();
    let answer: () => void = () => undefined;
    sqs.once(
      ChangeMessageVisibilityBatchCommand,
      () =>
        new Promise((resolve) => {
          answer = () => resolve({});
        }),
    );
    const a = delivery('a');
    const steps: string[] = [];

    await extender.extendWhile([a], async (lease) => {
      await jest.advanceTimersByTimeAsync(BEAT_MS);
      const settling = lease.settle(a).then(() => steps.push('settled'));
      await Promise.resolve();
      steps.push('extension answered');
      answer();
      await settling;
    });

    expect(steps).toEqual(['extension answered', 'settled']);
  });
});
