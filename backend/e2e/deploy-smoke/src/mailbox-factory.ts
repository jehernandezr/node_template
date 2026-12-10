import {
  AwsClientFactory,
  AwsErrorTranslator,
  SesInboxQueue,
} from '@platform/adapters-aws';
import { SystemClock } from '@platform/kernel';
import type { Mailbox } from './mailbox.ts';
import { MailboxKind } from './mailbox-kind.enum.ts';
import { MailpitMailbox } from './mailpit-mailbox.ts';
import { SesInboxMailbox } from './ses-inbox-mailbox.ts';
import type { SmokeSettings } from './smoke-settings.ts';

/** Opens the mailbox the settings name. Whoever opens it closes it. */
export class MailboxFactory {
  /**
   * @param clients Creates the SDK clients, with the credentials of the default chain.
   */
  constructor(private readonly clients = new AwsClientFactory()) {}

  /**
   * Opens the mailbox of a run.
   * @param settings Settings of the run.
   * @returns The mailbox.
   */
  open(settings: SmokeSettings): Mailbox {
    const { mailbox, emailDomain } = settings;
    if (mailbox.kind === MailboxKind.Mailpit) {
      return new MailpitMailbox(mailbox.url, emailDomain);
    }
    const queue = new SesInboxQueue(
      this.clients.sqs({
        AWS_REGION: mailbox.region,
        ...(mailbox.endpoint === undefined
          ? {}
          : { AWS_ENDPOINT_URL: mailbox.endpoint }),
      }),
      mailbox.queueUrl,
      new SystemClock(),
      new AwsErrorTranslator(),
    );
    return new SesInboxMailbox(queue, emailDomain);
  }
}
