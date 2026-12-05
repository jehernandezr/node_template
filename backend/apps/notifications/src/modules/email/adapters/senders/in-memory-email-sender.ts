import type { OutgoingEmail } from '../../domain/outgoing-email.js';
import { EmailSender } from '../../domain/ports/email-sender.js';

/** Provider-less mode: keeps emails in the process. Used locally without Mailpit and in tests. */
export class InMemoryEmailSender extends EmailSender {
  readonly sent: OutgoingEmail[] = [];

  override async send(email: OutgoingEmail): Promise<string> {
    this.sent.push(email);
    return `memory-${this.sent.length}`;
  }
}
