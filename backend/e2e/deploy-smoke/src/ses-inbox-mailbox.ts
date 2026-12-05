import { randomUUID } from 'node:crypto';
import type { InboundEmail, SesInboxQueue } from '@platform/adapters-aws';
import { Mailbox, type MailMatcher, type MailMessage } from './mailbox.js';

/**
 * The mailbox of an AWS environment: an SES receipt rule for the smoke domain publishes each email to SNS, which
 * delivers it to the SQS queue this mailbox reads.
 */
export class SesInboxMailbox extends Mailbox {
  /**
   * @param queue The queue the SES receipt rule feeds.
   * @param domain Domain the receipt rule receives.
   */
  constructor(
    private readonly queue: SesInboxQueue,
    private readonly domain: string,
  ) {
    super();
  }

  override newAddress(): string {
    return `smoke+${randomUUID()}@${this.domain}`;
  }

  override async waitFor(
    to: string,
    matches: MailMatcher,
    timeoutMs: number,
  ): Promise<MailMessage> {
    const recipient = to.toLowerCase();
    const email = await this.queue.take((received) => {
      const message = SesInboxMailbox.messageOf(received);
      return (
        message.to.some((address) => address.toLowerCase() === recipient) &&
        matches(message)
      );
    }, timeoutMs);
    if (email === undefined) {
      throw new Error(
        `A matching email to ${to} did not arrive within ${timeoutMs} ms`,
      );
    }
    return SesInboxMailbox.messageOf(email);
  }

  override close(): void {
    this.queue.close();
  }

  private static messageOf(email: InboundEmail): MailMessage {
    return { to: email.destination, subject: email.subject, text: email.text };
  }
}
