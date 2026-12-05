import { DomainError } from '@platform/kernel';
import { NotificationsErrorCode } from '@contracts/notifications';

/** The recipient is in the suppression list: a previous bounce or complaint asked not to write to them. */
export class RecipientSuppressedError extends DomainError {
  readonly code = NotificationsErrorCode.EmailRecipientSuppressed;

  constructor() {
    super('The recipient is suppressed');
  }
}
