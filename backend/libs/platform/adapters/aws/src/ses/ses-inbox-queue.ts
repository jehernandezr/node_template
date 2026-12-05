import {
  DeleteMessageCommand,
  ReceiveMessageCommand,
  type Message,
  type SQSClient,
} from '@aws-sdk/client-sqs';
import type { Clock } from '@platform/kernel';
import type { AwsErrorTranslator } from '../aws-error-translator.js';
import { AwsOperation } from '../aws-operation.enum.js';
import type { InboundEmail } from './inbound-email.js';
import { SesReceivedNotification } from './ses-received-notification.js';

/**
 * Reads the emails an SES receipt rule publishes to SNS and SNS delivers to an SQS queue. Takes the first email
 * that matches and deletes its message; the messages it does not take return to the queue when their visibility
 * timeout ends, for whoever waits for them.
 */
export class SesInboxQueue {
  static readonly MAX_WAIT_SECONDS = 20;
  static readonly MAX_MESSAGES = 10;
  private static readonly MS_PER_SECOND = 1000;

  constructor(
    private readonly sqs: SQSClient,
    private readonly queueUrl: string,
    private readonly clock: Clock,
    private readonly errors: AwsErrorTranslator,
  ) {}

  /**
   * Long-polls the queue until an email matches or the time runs out.
   * @param matches Whether an email is the one wanted.
   * @param timeoutMs How long to wait.
   * @returns The email, or `undefined` when none matched in time.
   * @throws MessagingError `PLATFORM.MESSAGING.TRANSPORT_FAILED` when SQS fails.
   */
  async take(
    matches: (email: InboundEmail) => boolean,
    timeoutMs: number,
  ): Promise<InboundEmail | undefined> {
    const deadline = this.clock.now().getTime() + timeoutMs;
    for (
      let remaining = timeoutMs;
      remaining > 0;
      remaining = deadline - this.clock.now().getTime()
    ) {
      for (const message of await this.receive(remaining)) {
        const email = SesReceivedNotification.parse(message.Body ?? '');
        if (email !== undefined && matches(email)) {
          await this.delete(message);
          return email;
        }
      }
    }
    return undefined;
  }

  /** Destroys the SDK client. Called once, by whoever owns the client. */
  close(): void {
    this.sqs.destroy();
  }

  private async receive(remainingMs: number): Promise<Message[]> {
    try {
      const output = await this.sqs.send(
        new ReceiveMessageCommand({
          QueueUrl: this.queueUrl,
          MaxNumberOfMessages: SesInboxQueue.MAX_MESSAGES,
          WaitTimeSeconds: Math.min(
            SesInboxQueue.MAX_WAIT_SECONDS,
            Math.ceil(remainingMs / SesInboxQueue.MS_PER_SECOND),
          ),
        }),
      );
      return output.Messages ?? [];
    } catch (error) {
      throw this.errors.translate(
        AwsOperation.ReceiveMessage,
        error,
        this.queueUrl,
      );
    }
  }

  private async delete(message: Message): Promise<void> {
    try {
      await this.sqs.send(
        new DeleteMessageCommand({
          QueueUrl: this.queueUrl,
          ReceiptHandle: message.ReceiptHandle,
        }),
      );
    } catch (error) {
      throw this.errors.translate(
        AwsOperation.DeleteMessage,
        error,
        this.queueUrl,
      );
    }
  }
}
