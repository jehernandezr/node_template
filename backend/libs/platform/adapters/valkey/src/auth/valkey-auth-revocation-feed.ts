import {
  AuthRevocationFeed,
  AuthStateKey,
  type RevocationHandler,
} from '@platform/auth';
import { ValkeyChannelSubscription } from '../valkey-channel-subscription.ts';
import type { ValkeySubscriberSource } from '../valkey-subscriber-source.ts';

/**
 * `AuthRevocationFeed` on the `auth:revocations` channel, through a `ValkeyChannelSubscription`: a single subscription
 * shared by all the handlers; messages that are not a `sid` and handler failures go to `onError` and never stop the
 * channel. Publishing is not here: it is done by `ValkeyAuthStateWriter.revokeSession`.
 */
export class ValkeyAuthRevocationFeed extends AuthRevocationFeed {
  /** Maximum length of a `sid` in the channel message. */
  private static readonly MAX_SESSION_ID_LENGTH = 128;

  private readonly subscription: ValkeyChannelSubscription<string>;

  constructor(
    subscribers: ValkeySubscriberSource,
    onError: (error: unknown) => void = () => undefined,
  ) {
    super();
    this.subscription = new ValkeyChannelSubscription(subscribers, {
      channel: AuthStateKey.REVOCATIONS_CHANNEL,
      decode: (message) =>
        message === '' ||
        message.length > ValkeyAuthRevocationFeed.MAX_SESSION_ID_LENGTH
          ? null
          : message,
      expected: 'a session id',
      onError,
    });
  }

  override subscribe(handler: RevocationHandler): Promise<() => Promise<void>> {
    return this.subscription.add(handler);
  }
}
