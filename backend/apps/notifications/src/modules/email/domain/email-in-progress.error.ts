import { DomainError } from '@platform/kernel';
import { NotificationsErrorCode } from '@contracts/notifications';

/** Another send of the same `messageId` is in progress: it is retried later and never sent in parallel. */
export class EmailInProgressError extends DomainError {
  readonly code = NotificationsErrorCode.EmailInProgress;

  constructor() {
    super('The same email is being sent', undefined, { retryable: true });
  }
}
