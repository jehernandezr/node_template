import { DomainError } from '@platform/kernel';
import { NotificationsErrorCode } from '@contracts/notifications';

/** No one registered a template with that key. */
export class TemplateUnknownError extends DomainError {
  readonly code = NotificationsErrorCode.EmailTemplateUnknown;

  constructor(template: string) {
    super('Unknown email template', { template });
  }
}
