import { DomainError } from '@platform/kernel';
import { NotificationsErrorCode } from '@contracts/notifications';

/** The template names a required value that did not arrive: the email is not sent incomplete. */
export class TemplateParameterMissingError extends DomainError {
  readonly code = NotificationsErrorCode.EmailTemplateParameterMissing;

  constructor(template: string, parameter: string) {
    super('A required template parameter is missing', { template, parameter });
  }
}
