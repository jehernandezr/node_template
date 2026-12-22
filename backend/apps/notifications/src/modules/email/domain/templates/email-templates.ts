import { AgreementCodeTemplate } from './agreement-code.template.ts';
import { EmailAlreadyRegisteredTemplate } from './email-already-registered.template.ts';
import { EmailChangeTemplate } from './email-change.template.ts';
import type { EmailTemplate } from './email-template.ts';
import { InvitationTemplate } from './invitation.template.ts';
import { MfaCodeTemplate } from './mfa-code.template.ts';
import { MfaRecoveryTemplate } from './mfa-recovery.template.ts';
import { NotificationTemplate } from './notification.template.ts';
import { PasswordResetTemplate } from './password-reset.template.ts';
import { VerifyEmailTemplate } from './verify-email.template.ts';

/** The templates notifications knows how to build, by their key. */
export class EmailTemplates {
  private readonly byKey: ReadonlyMap<string, EmailTemplate>;

  constructor(
    templates: readonly EmailTemplate[] = [
      new VerifyEmailTemplate(),
      new PasswordResetTemplate(),
      new MfaCodeTemplate(),
      new EmailChangeTemplate(),
      new InvitationTemplate(),
      new EmailAlreadyRegisteredTemplate(),
      new MfaRecoveryTemplate(),
      new AgreementCodeTemplate(),
      new NotificationTemplate(),
    ],
  ) {
    this.byKey = new Map(templates.map((template) => [template.key, template]));
  }

  /**
   * Looks a template up by its key.
   * @param key Template key.
   * @returns The template, or `null` when unknown.
   */
  find(key: string): EmailTemplate | null {
    return this.byKey.get(key) ?? null;
  }
}
