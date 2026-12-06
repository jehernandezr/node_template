import { Guard } from '@platform/kernel';
import { MessagingError } from './messaging-error.ts';
import { MessagingErrorCode } from './messaging-error-code.enum.ts';

/** Guard of `@platform/messaging`: every violation surfaces as a `MessagingError` `InvalidOptions`. */
export class MessagingGuard {
  static readonly instance = new Guard(
    (message) => new MessagingError(MessagingErrorCode.InvalidOptions, message),
  );
}
