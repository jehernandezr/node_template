import type { OutgoingEmail } from '../domain/outgoing-email.ts';
import { EmailSender } from '../ports/email-sender.ts';

/**
 * Provider-less mode: keeps emails in the process. Used locally and in tests, where it can also refuse every email
 * for a while, as a provider that fails until it recovers.
 */
export class InMemoryEmailSender extends EmailSender {
  static readonly REFUSAL = 'The in-memory email provider refuses emails';

  readonly sent: OutgoingEmail[] = [];
  private refusing = false;

  override async send(email: OutgoingEmail): Promise<string> {
    if (this.refusing) {
      throw new Error(InMemoryEmailSender.REFUSAL);
    }
    this.sent.push(email);
    return `memory-${this.sent.length}`;
  }

  /** Refuses every email until `accept()`, as a provider that fails for a while. */
  refuse(): void {
    this.refusing = true;
  }

  /** Accepts emails again after `refuse()`. */
  accept(): void {
    this.refusing = false;
  }
}
