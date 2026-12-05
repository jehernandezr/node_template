import { IdentityMailer } from '../../domain/ports/identity-mailer.js';
import type { OutgoingEmail } from '../../domain/outgoing-email.js';

/** In-memory identity mailer: stores each send and exposes the last one; it can fail the next send. */
export class InMemoryIdentityMailer extends IdentityMailer {
  readonly sent: OutgoingEmail[] = [];
  private failure: Error | undefined;

  override async send(email: OutgoingEmail): Promise<void> {
    const failure = this.failure;
    if (failure !== undefined) {
      this.failure = undefined;
      throw failure;
    }
    this.sent.push(email);
  }

  /**
   * Makes the next send throw, as a mailer whose provider is down does.
   * @param error Error the next send throws.
   */
  failNext(error: Error): void {
    this.failure = error;
  }

  last(): OutgoingEmail | undefined {
    return this.sent[this.sent.length - 1];
  }
}
