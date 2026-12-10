import type { MessageDefinition } from '../contracts/message-contract.ts';

/** Metadata that `@Subscribe` leaves on a method and that `MessagingExplorer` reads. */
export class SubscribeMetadata {
  static readonly KEY = Symbol('platform.messaging.subscribe');

  /**
   * Contract `method` subscribes to, or `null` if it is not decorated.
   * @param method Method to read.
   * @returns The contract, or `null`.
   */
  static contractOf(method: unknown): MessageDefinition | null {
    if (typeof method !== 'function') {
      return null;
    }
    return (
      (Reflect.getMetadata(SubscribeMetadata.KEY, method) as
        MessageDefinition | undefined) ?? null
    );
  }
}
