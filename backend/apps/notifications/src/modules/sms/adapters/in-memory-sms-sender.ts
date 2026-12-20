import { SmsSender } from '../ports/sms-sender.ts';

/** A text message sent in memory mode. */
export interface SentSms {
  readonly to: string;
  readonly text: string;
}

/** Provider-less mode for `local` and the tests: stores what was sent. */
export class InMemorySmsSender extends SmsSender {
  readonly sent: SentSms[] = [];

  override async send(to: string, text: string): Promise<string> {
    this.sent.push({ to, text });
    return `memory-sms-${this.sent.length}`;
  }
}
