import type { UserRef } from '@contracts/platform';
import { AcceptanceCodeMailer } from '../../../ports/acceptance-code-mailer.ts';

/** Keeps each code it is asked to send, by code id, as the person's inbox would. */
export class RecordingCodeMailer extends AcceptanceCodeMailer {
  readonly sent = new Map<string, { user: UserRef; code: string }>();

  override async send(
    user: UserRef,
    codeId: string,
    code: string,
  ): Promise<void> {
    this.sent.set(codeId, { user, code });
  }

  /**
   * The digits sent with a code.
   * @param codeId Code id.
   * @returns The digits.
   */
  codeOf(codeId: string): string {
    const sent = this.sent.get(codeId);
    if (sent === undefined) {
      throw new Error(`no code ${codeId} was sent`);
    }
    return sent.code;
  }
}
