import type { MailMatcher, MailMessage } from './mailbox.ts';

/** The identity emails that carry a one-time code. */
export enum MailedCodeKind {
  EmailVerification = 'email_verification',
  MfaCode = 'mfa_code',
}

/**
 * Reads the one-time code of an identity email in English, as the notifications templates render it: the email
 * verification token (base64url) or the digits of an MFA code, followed by a full stop.
 */
export class MailedCode {
  private static readonly PATTERNS: Readonly<Record<MailedCodeKind, RegExp>> = {
    [MailedCodeKind.EmailVerification]:
      /Your code to confirm your email is ([A-Za-z0-9_-]+)\./,
    [MailedCodeKind.MfaCode]: /Your one-time code is ([A-Za-z0-9_-]+)\./,
  };

  /**
   * A matcher for the emails that carry a code of a kind.
   * @param kind Kind of email.
   * @returns The matcher.
   */
  static carriedBy(kind: MailedCodeKind): MailMatcher {
    return (message) => MailedCode.find(kind, message.text) !== null;
  }

  /**
   * Reads the code of an email.
   * @param kind Kind of email.
   * @param message The email.
   * @returns The code.
   * @throws Error when the body has no code of that kind.
   */
  static of(kind: MailedCodeKind, message: MailMessage): string {
    const code = MailedCode.find(kind, message.text);
    if (code === null) {
      throw new Error(`The email "${message.subject}" has no ${kind} code`);
    }
    return code;
  }

  private static find(kind: MailedCodeKind, text: string): string | null {
    return MailedCode.PATTERNS[kind].exec(text)?.[1] ?? null;
  }
}
