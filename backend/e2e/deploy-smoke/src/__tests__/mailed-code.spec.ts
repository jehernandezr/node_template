import { randomBytes } from 'node:crypto';
import { MailedCode } from '../mailed-code.js';
import { MailedCodeKind } from '../mailed-code-kind.enum.js';

describe('MailedCode', () => {
  const token = `${randomBytes(32).toString('base64url')}-_`;
  const verification = {
    to: ['smoke+1@inbox.example.com'],
    subject: 'Confirm your email',
    text: `Hi Deploy smoke,\n\nYour code to confirm your email is ${token}.`,
  };
  const mfa = {
    to: ['smoke+1@inbox.example.com'],
    subject: 'Your sign-in code',
    text: 'Your one-time code is 042917.\n\nIf you did not try to sign in, change your password.',
  };

  it('reads the base64url token of the verification email', () => {
    expect(MailedCode.of(MailedCodeKind.EmailVerification, verification)).toBe(
      token,
    );
  });

  it('reads the digits of the MFA email, leading zeros included', () => {
    expect(MailedCode.of(MailedCodeKind.MfaCode, mfa)).toBe('042917');
  });

  it('matches only the emails of its kind', () => {
    const isMfa = MailedCode.carriedBy(MailedCodeKind.MfaCode);

    expect(isMfa(mfa)).toBe(true);
    expect(isMfa(verification)).toBe(false);
  });

  it('names the subject when the email has no code of that kind', () => {
    expect(() => MailedCode.of(MailedCodeKind.EmailVerification, mfa)).toThrow(
      'The email "Your sign-in code" has no email_verification code',
    );
  });
});
