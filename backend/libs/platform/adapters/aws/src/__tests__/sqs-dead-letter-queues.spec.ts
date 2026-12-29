import {
  DeleteMessageCommand,
  GetQueueAttributesCommand,
  GetQueueUrlCommand,
  ListQueuesCommand,
  ReceiveMessageCommand,
  SendMessageCommand,
  StartMessageMoveTaskCommand,
} from '@aws-sdk/client-sqs';
import { AwsErrorTranslator } from '../aws-error-translator.ts';
import { AwsMessagingNames } from '../aws-messaging-names.ts';
import { DeadLetterAttribute } from '../dead-letter-attribute.enum.ts';
import { SqsDeadLetterQueues } from '../sqs-dead-letter-queues.ts';
import { FakeSqsClient } from './utils/doubles/fake-sqs-client.ts';
import { AWS_TEST_SETTINGS } from './utils/servers/aws-test-settings.ts';

const URL = 'https://sqs.local/';
const prefix = AWS_TEST_SETTINGS.MESSAGING_NAME_PREFIX;

function setup() {
  const sqs = new FakeSqsClient()
    .on(ListQueuesCommand, () => ({
      QueueUrls: [
        `${URL}${prefix}-reports-work`,
        `${URL}${prefix}-reports-work-dlq`,
        `${URL}${prefix}-billing-commands-dlq.fifo`,
      ],
    }))
    .on(GetQueueAttributesCommand, (input) => ({
      Attributes: {
        ApproximateNumberOfMessages: input.QueueUrl?.endsWith('.fifo')
          ? '1'
          : '2',
        QueueArn: `arn:aws:sqs:us-east-1:000000000000:${input.QueueUrl?.slice(URL.length)}`,
      },
    }))
    .on(GetQueueUrlCommand, (input) => ({
      QueueUrl: `${URL}${input.QueueName}`,
    }));
  const errors = new AwsErrorTranslator();
  const names = new AwsMessagingNames(AWS_TEST_SETTINGS, sqs, errors);
  return {
    sqs,
    queues: new SqsDeadLetterQueues(sqs, names, AWS_TEST_SETTINGS, errors),
  };
}

describe('SqsDeadLetterQueues', () => {
  it('lists the dead-letter queues under the prefix by their source queue', async () => {
    const { queues } = setup();

    expect(await queues.list()).toEqual({
      queues: [
        { queue: 'billing-commands', messages: 1 },
        { queue: 'reports-work', messages: 2 },
      ],
    });
  });

  it('reads the first messages with their error and leaves them visible', async () => {
    const { sqs, queues } = setup();
    sqs.on(ReceiveMessageCommand, () => ({
      Messages: [
        {
          MessageId: 'm-1',
          Body: '{"type":"reports.report.generate.v1"}',
          Attributes: {
            ApproximateReceiveCount: '4',
            SentTimestamp: '1767225600000',
          },
          MessageAttributes: {
            [DeadLetterAttribute.Error]: {
              DataType: 'String',
              StringValue: 'template missing',
            },
          },
        },
      ],
    }));

    const read = await queues.peek('reports-work');

    expect(read).toEqual({
      queue: 'reports-work',
      messages: [
        {
          messageId: 'm-1',
          type: 'reports.report.generate.v1',
          error: 'template missing',
          errorCode: null,
          receiveCount: 4,
          sentAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    });
    expect(sqs.sentOf(ReceiveMessageCommand)[0]?.input).toMatchObject({
      QueueUrl: `${URL}${prefix}-reports-work-dlq`,
      VisibilityTimeout: 0,
    });
  });

  it('redrives a standard queue with a message move task', async () => {
    const { sqs, queues } = setup();

    expect(await queues.redrive('reports-work')).toEqual({
      queue: 'reports-work',
      moved: 2,
    });
    expect(sqs.sentOf(StartMessageMoveTaskCommand)[0]?.input).toEqual({
      SourceArn: `arn:aws:sqs:us-east-1:000000000000:${prefix}-reports-work-dlq`,
    });
  });

  it('redrives a FIFO queue by sending each message back with its group', async () => {
    const { sqs, queues } = setup();
    sqs.once(ReceiveMessageCommand, () => ({
      Messages: [
        {
          MessageId: 'm-9',
          ReceiptHandle: 'rh-9',
          Body: '{}',
          Attributes: { MessageGroupId: 'tenant-1' },
        },
      ],
    }));

    expect(await queues.redrive('billing-commands')).toEqual({
      queue: 'billing-commands',
      moved: 1,
    });
    expect(sqs.sentOf(SendMessageCommand)[0]?.input).toEqual({
      QueueUrl: `${URL}${prefix}-billing-commands.fifo`,
      MessageBody: '{}',
      MessageGroupId: 'tenant-1',
      MessageDeduplicationId: 'm-9',
    });
    expect(sqs.sentOf(DeleteMessageCommand)[0]?.input).toEqual({
      QueueUrl: `${URL}${prefix}-billing-commands-dlq.fifo`,
      ReceiptHandle: 'rh-9',
    });
  });

  it('answers null for a queue that does not exist', async () => {
    const { queues } = setup();

    expect(await queues.peek('missing')).toBeNull();
    expect(await queues.redrive('missing')).toBeNull();
  });
});
