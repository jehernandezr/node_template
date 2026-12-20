import { Injectable } from '@nestjs/common';
import { IdentitySmsSender } from '../ports/identity-sms-sender.ts';
import type { OutgoingSms } from '../domain/outgoing-sms.ts';

/**
 * In-memory SMS (`IDENTITY_MAILER=memory`): keeps the latest sends so the end-to-end tests can read the codes. It
 * sends nothing: a real environment uses `notifications`.
 */
@Injectable()
export class MemoryIdentitySmsSender extends IdentitySmsSender {
  private static readonly KEPT = 200;
  private readonly outbox: OutgoingSms[] = [];

  override async send(sms: OutgoingSms): Promise<void> {
    this.outbox.push(sms);
    if (this.outbox.length > MemoryIdentitySmsSender.KEPT) {
      this.outbox.shift();
    }
  }

  /**
   * The last SMS sent to a phone.
   * @param to Phone in E.164.
   * @returns The SMS, or `null` when none was sent.
   */
  lastTo(to: string): OutgoingSms | null {
    return [...this.outbox].reverse().find((sms) => sms.to === to) ?? null;
  }

  /**
   * Lists every SMS sent, oldest first.
   * @returns The messages.
   */
  sent(): readonly OutgoingSms[] {
    return this.outbox;
  }
}
