import type { OutgoingEmail } from '../domain/outgoing-email.ts';
import { EmailSender } from '../ports/email-sender.ts';

/** Provider-less mode: keeps emails in the process. Used locally without Mailpit and in tests. */
export class InMemoryEmailSender extends EmailSender {
  readonly sent: OutgoingEmail[] = [];

  override async send(email: OutgoingEmail): Promise<string> {
    this.sent.push(email);
    return `memory-${this.sent.length}`;
  }
}
