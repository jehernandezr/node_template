import {
  DeleteMessageCommand,
  ReceiveMessageCommand,
  type ReceiveMessageCommandInput,
} from '@aws-sdk/client-sqs';
import { FixedClock } from '@platform/kernel/test-utils';
import { MessagingError, MessagingErrorCode } from '@platform/messaging';
import { AwsErrorTranslator } from '../../aws-error-translator.ts';
import {
  FakeSqsClient,
  SesInboxMessages,
} from '../../__tests__/utils/index.ts';
import type { InboundEmail } from '../inbound-email.ts';
import { SesInboxQueue } from '../ses-inbox-queue.ts';

const QUEUE_URL = 'https://sqs.us-east-1.amazonaws.com/000000000000/inbox';

class ThrottlingError extends Error {
  readonly $fault = 'client';
  readonly $retryable = { throttling: true };
}

function setup() {
  const sqs = new FakeSqsClient();
  const clock = new FixedClock();
  const queue = new SesInboxQueue(
    sqs,
    QUEUE_URL,
    clock,
    new AwsErrorTranslator(),
  );
  return { sqs, clock, queue };
}

const message = (handle: string, to: string, text: string) => ({
  MessageId: handle,
  ReceiptHandle: handle,
  Body: SesInboxMessages.snsBody({ to, subject: 'Code', text }),
});

const to =
  (address: string) =>
  (email: InboundEmail): boolean =>
    email.destination.includes(address);

describe('SesInboxQueue', () => {
  it('takes the first matching email and deletes only its message', async () => {
    const { sqs, queue } = setup();
    sqs
      .once(ReceiveMessageCommand, () => ({
        Messages: [message('other', 'someone@inbox.example.com', 'Not mine')],
      }))
      .once(ReceiveMessageCommand, () => ({
        Messages: [
          message('mine', 'smoke+1@inbox.example.com', 'Your code is 1.'),
        ],
      }));

    const email = await queue.take(to('smoke+1@inbox.example.com'), 60_000);

    expect(email).toEqual({
      destination: ['smoke+1@inbox.example.com'],
      subject: 'Code',
      text: 'Your code is 1.',
    });
    expect(sqs.sentOf(DeleteMessageCommand).map((sent) => sent.input)).toEqual([
      { QueueUrl: QUEUE_URL, ReceiptHandle: 'mine' },
    ]);
  });

  it('long-polls for at most the time left, capped at the SQS maximum', async () => {
    const { sqs, clock, queue } = setup();
    sqs.on(ReceiveMessageCommand, () => {
      clock.advance(20_000);
      return {};
    });

    const email = await queue.take(to('nobody@inbox.example.com'), 45_000);

    expect(email).toBeUndefined();
    expect(
      sqs
        .sentOf(ReceiveMessageCommand)
        .map(
          (sent) => (sent.input as ReceiveMessageCommandInput).WaitTimeSeconds,
        ),
    ).toEqual([20, 20, 5]);
    expect(sqs.sentOf(DeleteMessageCommand)).toEqual([]);
  });

  it('skips bodies that are not SES notifications', async () => {
    const { sqs, queue } = setup();
    sqs
      .once(ReceiveMessageCommand, () => ({
        Messages: [
          { MessageId: 'x', ReceiptHandle: 'x', Body: 'plain text' },
          message('mine', 'smoke+2@inbox.example.com', 'Hello'),
        ],
      }))
      .on(ReceiveMessageCommand, () => ({}));

    const email = await queue.take(to('smoke+2@inbox.example.com'), 1_000);

    expect(email?.text).toBe('Hello');
  });

  it('reports an SQS failure as a transport failure', async () => {
    const { sqs, queue } = setup();
    sqs.on(ReceiveMessageCommand, () => {
      throw new ThrottlingError('slow down');
    });

    const taking = queue.take(to('smoke@inbox.example.com'), 1_000);

    await expect(taking).rejects.toBeInstanceOf(MessagingError);
    await expect(taking).rejects.toMatchObject({
      code: MessagingErrorCode.TransportFailed,
    });
  });

  it('destroys the client on close', () => {
    const { sqs, queue } = setup();

    queue.close();

    expect(sqs.closes).toBe(1);
  });
});
