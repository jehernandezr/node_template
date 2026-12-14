import { GetQueueUrlCommand, SendMessageCommand } from '@aws-sdk/client-sqs';
import { PublishCommand } from '@aws-sdk/client-sns';
import { MessagingErrorCode, TargetKind } from '@platform/messaging';
import { AwsErrorTranslator } from '../aws-error-translator.ts';
import { AwsMessagingNames } from '../aws-messaging-names.ts';
import { SnsSqsEnvelopePublisher } from '../sns-sqs-envelope-publisher.ts';
import { AWS_TEST_SETTINGS } from './utils/servers/aws-test-settings.ts';
import { EnvelopeBody } from './utils/samples/envelope-body.ts';
import { FakeSnsClient } from './utils/doubles/fake-sns-client.ts';
import { FakeSqsClient } from './utils/doubles/fake-sqs-client.ts';
import { TaskClosed } from './utils/samples/test-contracts.ts';

function setup() {
  const sns = new FakeSnsClient();
  const sqs = new FakeSqsClient().on(GetQueueUrlCommand, (input) => ({
    QueueUrl: `https://sqs.local/${input.QueueName}`,
  }));
  const errors = new AwsErrorTranslator();
  const names = new AwsMessagingNames(AWS_TEST_SETTINGS, sqs, errors);
  const publisher = new SnsSqsEnvelopePublisher(sns, sqs, names, errors);
  return { sns, sqs, publisher };
}

const bodies = new EnvelopeBody();

describe('SnsSqsEnvelopePublisher', () => {
  it('publishes events to the topic ARN with the envelope as body', async () => {
    const { publisher, sns } = setup();
    const message = bodies.envelope(TaskClosed.type, { taskId: 't-1' });

    await publisher.publish(message, {
      kind: TargetKind.Topic,
      name: 'tasks-events',
      fifo: false,
    });

    expect(sns.sentOf(PublishCommand)[0]?.input).toEqual({
      TopicArn: 'arn:aws:sns:us-east-1:000000000000:test-tasks-events',
      Message: JSON.stringify(message),
    });
  });

  it('sends the group and the envelope id as deduplication id to FIFO topics', async () => {
    const { publisher, sns } = setup();
    const message = bodies.envelope(TaskClosed.type, { taskId: 't-9' });

    await publisher.publish(
      message,
      { kind: TargetKind.Topic, name: 'ledger-events', fifo: true },
      { groupId: 'acc-1' },
    );

    expect(sns.sentOf(PublishCommand)[0]?.input).toMatchObject({
      TopicArn: 'arn:aws:sns:us-east-1:000000000000:test-ledger-events.fifo',
      MessageGroupId: 'acc-1',
      MessageDeduplicationId: message.id,
    });
  });

  it('rejects a FIFO topic publish without a group', async () => {
    const { publisher, sns } = setup();

    await expect(
      publisher.publish(bodies.envelope(TaskClosed.type, {}), {
        kind: TargetKind.Topic,
        name: 'ledger-events',
        fifo: true,
      }),
    ).rejects.toMatchObject({ code: MessagingErrorCode.InvalidOptions });
    expect(sns.sentOf(PublishCommand)).toHaveLength(0);
  });

  it('sends commands to the queue URL with their delay in seconds', async () => {
    const { publisher, sqs } = setup();

    await publisher.publish(
      bodies.envelope(TaskClosed.type, {}),
      { kind: TargetKind.Queue, name: 'reports-work', fifo: false },
      { delayMs: 1_500 },
    );

    expect(sqs.sentOf(SendMessageCommand)[0]?.input).toMatchObject({
      QueueUrl: 'https://sqs.local/test-reports-work',
      DelaySeconds: 2,
    });
  });

  it('sends a delay of exactly the 900 seconds of SQS', async () => {
    const { publisher, sqs } = setup();

    await publisher.publish(
      bodies.envelope(TaskClosed.type, {}),
      { kind: TargetKind.Queue, name: 'reports-work', fifo: false },
      { delayMs: 900_000 },
    );

    expect(sqs.sentOf(SendMessageCommand)[0]?.input).toMatchObject({
      DelaySeconds: 900,
    });
  });

  it('rejects a delay above the 900 seconds of SQS instead of cutting it short', async () => {
    const { publisher, sqs } = setup();

    await expect(
      publisher.publish(
        bodies.envelope(TaskClosed.type, {}),
        { kind: TargetKind.Queue, name: 'reports-work', fifo: false },
        { delayMs: 900_001 },
      ),
    ).rejects.toMatchObject({ code: MessagingErrorCode.InvalidOptions });
    expect(sqs.sentOf(SendMessageCommand)).toEqual([]);
  });

  it('translates a failed topic publish, retryable unless the client is at fault', async () => {
    const { publisher, sns } = setup();
    sns.once(PublishCommand, () => {
      throw Object.assign(new Error('denied'), {
        name: 'AuthorizationErrorException',
        $fault: 'client',
      });
    });

    await expect(
      publisher.publish(bodies.envelope(TaskClosed.type, {}), {
        kind: TargetKind.Topic,
        name: 'tasks-events',
      }),
    ).rejects.toMatchObject({
      code: MessagingErrorCode.TransportFailed,
      retryable: false,
      message: expect.stringContaining('sns:Publish'),
    });
  });

  it('translates a failed queue send with the SendMessage operation', async () => {
    const { publisher, sqs } = setup();
    sqs.once(SendMessageCommand, () => {
      throw Object.assign(new Error('down'), {
        name: 'ServiceUnavailable',
        $fault: 'server',
      });
    });

    await expect(
      publisher.publish(bodies.envelope(TaskClosed.type, {}), {
        kind: TargetKind.Queue,
        name: 'reports-work',
        fifo: false,
      }),
    ).rejects.toMatchObject({
      code: MessagingErrorCode.TransportFailed,
      retryable: true,
      message: expect.stringContaining('sqs:SendMessage'),
    });
  });
});
