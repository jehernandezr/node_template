import type { UserRef } from '@contracts/platform';

/** Emails a person the code that accepts an agreement. */
export abstract class AcceptanceCodeMailer {
  /**
   * Sends the code to the person's email, in their language.
   * @param user Person and home tenant.
   * @param codeId Id of the code, which also keys the message.
   * @param code The digits.
   */
  abstract send(user: UserRef, codeId: string, code: string): Promise<void>;
}
