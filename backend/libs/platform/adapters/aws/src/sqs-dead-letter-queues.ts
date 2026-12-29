import {
  DeleteMessageCommand,
  GetQueueAttributesCommand,
  ListQueuesCommand,
  ReceiveMessageCommand,
  SendMessageCommand,
  StartMessageMoveTaskCommand,
  type Message,
  type SQSClient,
} from '@aws-sdk/client-sqs';
import {
  DEAD_LETTER_SUFFIX,
  DeadLetterLimits,
  type DeadLetteredMessage,
  type DeadLetteredMessages,
  type DeadLetterQueueList,
  type DeadLetterRedrive,
} from '@contracts/platform';
import { DeadLetterQueues } from '@platform/messaging';
import type { AwsErrorTranslator } from './aws-error-translator.ts';
import {
  AwsMessagingNames,
  type AwsNamingSettings,
} from './aws-messaging-names.ts';
import { AwsOperation } from './aws-operation.enum.ts';
import { DeadLetterAttribute } from './dead-letter-attribute.enum.ts';

/** A dead-letter queue found under the messaging prefix. */
interface FoundQueue {
  readonly url: string;
  readonly fifo: boolean;
}

/**
 * `DeadLetterQueues` over the SQS queues of the environment: the ones under `MESSAGING_NAME_PREFIX` whose name ends
 * in the dead-letter suffix, named by their source queue. A read receives with a zero visibility timeout, so the
 * messages stay visible but their receive count grows. A standard queue is redriven with a message move task to the
 * queues its messages came from; a FIFO one, which a move task does not take, by sending each message back to its
 * source queue with its group and deleting it.
 */
export class SqsDeadLetterQueues extends DeadLetterQueues {
  private static readonly APPROXIMATE_MESSAGES = 'ApproximateNumberOfMessages';
  private static readonly QUEUE_ARN = 'QueueArn';

  constructor(
    private readonly sqs: SQSClient,
    private readonly names: AwsMessagingNames,
    private readonly settings: AwsNamingSettings,
    private readonly errors: AwsErrorTranslator,
  ) {
    super();
  }

  /** {@inheritDoc DeadLetterQueues.list} */
  override async list(): Promise<DeadLetterQueueList> {
    const found = await this.queues();
    const queues = await Promise.all(
      [...found].map(async ([queue, { url }]) => ({
        queue,
        messages: await this.count(url),
      })),
    );
    return { queues: queues.sort((a, b) => a.queue.localeCompare(b.queue)) };
  }

  /** {@inheritDoc DeadLetterQueues.peek} */
  override async peek(queue: string): Promise<DeadLetteredMessages | null> {
    const found = (await this.queues()).get(queue);
    if (found === undefined) {
      return null;
    }
    const messages = await this.receive(found.url, 0);
    return {
      queue,
      messages: messages.map((message) => SqsDeadLetterQueues.view(message)),
    };
  }

  /** {@inheritDoc DeadLetterQueues.redrive} */
  override async redrive(queue: string): Promise<DeadLetterRedrive | null> {
    const found = (await this.queues()).get(queue);
    if (found === undefined) {
      return null;
    }
    const moved = await this.count(found.url);
    if (moved > 0) {
      await (found.fifo
        ? this.moveFifo(queue, found.url, moved)
        : this.startMove(found.url));
    }
    return { queue, moved };
  }

  private async queues(): Promise<Map<string, FoundQueue>> {
    const prefix = `${this.settings.MESSAGING_NAME_PREFIX}-`;
    const found = new Map<string, FoundQueue>();
    let nextToken: string | undefined;
    do {
      const output = await this.call(AwsOperation.ListQueues, prefix, () =>
        this.sqs.send(
          new ListQueuesCommand({
            QueueNamePrefix: prefix,
            NextToken: nextToken,
          }),
        ),
      );
      for (const url of output.QueueUrls ?? []) {
        const name = url.slice(url.lastIndexOf('/') + 1);
        const fifo = name.endsWith(AwsMessagingNames.FIFO_SUFFIX);
        const bare = fifo
          ? name.slice(0, -AwsMessagingNames.FIFO_SUFFIX.length)
          : name;
        if (bare.endsWith(DEAD_LETTER_SUFFIX)) {
          found.set(bare.slice(prefix.length, -DEAD_LETTER_SUFFIX.length), {
            url,
            fifo,
          });
        }
      }
      nextToken = output.NextToken;
    } while (nextToken !== undefined);
    return found;
  }

  private async attributes(url: string): Promise<Record<string, string>> {
    const output = await this.call(AwsOperation.GetQueueAttributes, url, () =>
      this.sqs.send(
        new GetQueueAttributesCommand({
          QueueUrl: url,
          AttributeNames: [
            SqsDeadLetterQueues.APPROXIMATE_MESSAGES,
            SqsDeadLetterQueues.QUEUE_ARN,
          ],
        }),
      ),
    );
    return output.Attributes ?? {};
  }

  private async count(url: string): Promise<number> {
    const value = (await this.attributes(url))[
      SqsDeadLetterQueues.APPROXIMATE_MESSAGES
    ];
    return Number(value ?? 0);
  }

  private async receive(url: string, visibility: number): Promise<Message[]> {
    const output = await this.call(AwsOperation.ReceiveMessage, url, () =>
      this.sqs.send(
        new ReceiveMessageCommand({
          QueueUrl: url,
          MaxNumberOfMessages: DeadLetterLimits.maxPeeked,
          VisibilityTimeout: visibility,
          WaitTimeSeconds: 0,
          MessageAttributeNames: ['All'],
          MessageSystemAttributeNames: ['All'],
        }),
      ),
    );
    return output.Messages ?? [];
  }

  private async startMove(url: string): Promise<void> {
    const arn = (await this.attributes(url))[SqsDeadLetterQueues.QUEUE_ARN];
    await this.call(AwsOperation.StartMessageMoveTask, url, () =>
      this.sqs.send(new StartMessageMoveTaskCommand({ SourceArn: arn })),
    );
  }

  private async moveFifo(
    queue: string,
    url: string,
    count: number,
  ): Promise<void> {
    const target = await this.names.queueUrl(this.names.queueName(queue, true));
    let left = count;
    while (left > 0) {
      const batch = await this.receive(url, 30);
      if (batch.length === 0) {
        return;
      }
      for (const message of batch) {
        await this.call(AwsOperation.SendMessage, target, () =>
          this.sqs.send(
            new SendMessageCommand({
              QueueUrl: target,
              MessageBody: message.Body ?? '',
              MessageGroupId:
                message.Attributes?.MessageGroupId ?? message.MessageId,
              MessageDeduplicationId: message.MessageId,
            }),
          ),
        );
        await this.call(AwsOperation.DeleteMessage, url, () =>
          this.sqs.send(
            new DeleteMessageCommand({
              QueueUrl: url,
              ReceiptHandle: message.ReceiptHandle,
            }),
          ),
        );
      }
      left -= batch.length;
    }
  }

  private async call<T>(
    operation: AwsOperation,
    target: string,
    send: () => Promise<T>,
  ): Promise<T> {
    try {
      return await send();
    } catch (err) {
      throw this.errors.translate(operation, err, target);
    }
  }

  private static view(message: Message): DeadLetteredMessage {
    const attribute = (name: DeadLetterAttribute) =>
      message.MessageAttributes?.[name]?.StringValue ?? null;
    const error = attribute(DeadLetterAttribute.Error);
    return {
      messageId: message.MessageId ?? '',
      type: SqsDeadLetterQueues.typeOf(message.Body),
      error: error?.slice(0, DeadLetterLimits.errorMaxLength) ?? null,
      errorCode: attribute(DeadLetterAttribute.ErrorCode),
      receiveCount: Number(message.Attributes?.ApproximateReceiveCount ?? 0),
      sentAt: new Date(
        Number(message.Attributes?.SentTimestamp ?? 0),
      ).toISOString(),
    };
  }

  private static typeOf(body: string | undefined): string | null {
    try {
      const parsed: unknown = JSON.parse(body ?? '');
      return typeof parsed === 'object' &&
        parsed !== null &&
        'type' in parsed &&
        typeof parsed.type === 'string'
        ? parsed.type.slice(0, DeadLetterLimits.fieldMaxLength) || null
        : null;
    } catch {
      return null;
    }
  }
}
