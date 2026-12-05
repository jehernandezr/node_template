import {
  AwsClientFactory,
  AwsErrorTranslator,
  SesInboxQueue,
} from '@platform/adapters-aws';
import { SystemClock } from '@platform/kernel';
import type { Mailbox } from './mailbox.js';
import { MailboxKind } from './mailbox-kind.enum.js';
import { MailpitMailbox } from './mailpit-mailbox.js';
import { MotoSesMailbox } from './moto-ses-mailbox.js';
import { SesInboxMailbox } from './ses-inbox-mailbox.js';
import type { SmokeSettings } from './smoke-settings.js';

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
    if (mailbox.kind === MailboxKind.MotoSes) {
      return new MotoSesMailbox(mailbox.url, emailDomain);
    }
    const queue = new SesInboxQueue(
      this.clients.sqs({ AWS_REGION: mailbox.region }),
      mailbox.queueUrl,
      new SystemClock(),
      new AwsErrorTranslator(),
    );
    return new SesInboxMailbox(queue, emailDomain);
  }
}
