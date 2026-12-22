import { EmailTemplate as EmailTemplateKey } from '@contracts/notifications';
import type { EmailCopy } from './email-copy.ts';
import { EmailTemplate } from './email-template.ts';

/** Email with a one-time code to accept an agreement. */
export class AgreementCodeTemplate extends EmailTemplate {
  readonly key = EmailTemplateKey.AgreementCode;
  readonly version = 1;
  protected readonly copies: Readonly<Record<string, EmailCopy>> = {
    es: {
      subject: 'Tu código para aceptar un acuerdo',
      lines: [
        'Tu código para aceptar el acuerdo es {code}.',
        'Si no estás aceptando un acuerdo, ignora este correo.',
      ],
    },
    en: {
      subject: 'Your code to accept an agreement',
      lines: [
        'Your code to accept the agreement is {code}.',
        'If you are not accepting an agreement, ignore this email.',
      ],
    },
  };
}
