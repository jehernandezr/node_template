import type { OutgoingSms } from '../domain/outgoing-sms.ts';

/** Sends identity's one-time codes by SMS. The real adapter delegates to the `notifications` service. */
export abstract class IdentitySmsSender {
  /**
   * Sends one code by SMS.
   * @param sms Template, phone, language and code.
   */
  abstract send(sms: OutgoingSms): Promise<void>;
}
