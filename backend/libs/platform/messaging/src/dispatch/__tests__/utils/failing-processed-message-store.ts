import { FixedClock } from '@platform/kernel/test-utils';
import { type Clock, ClaimRequest } from '@platform/kernel';
import { InMemoryProcessedMessageStore } from '../../../__tests__/utils/in-memory-processed-message-store.ts';
import { StoreOperation } from './store-operation.enum.ts';

/**
 * Store that throws `error` on the given operation, the given number of times. The
 * other operations behave like the in-memory store.
 */
export class FailingProcessedMessageStore extends InMemoryProcessedMessageStore {
  private remaining: number;

  constructor(
    private readonly operation: StoreOperation,
    private readonly error: Error,
    times: number = Number.POSITIVE_INFINITY,
    clock: Clock = new FixedClock(),
  ) {
    super(clock);
    this.remaining = times;
  }

  override claim(
    key: string,
    request: ClaimRequest,
  ): ReturnType<InMemoryProcessedMessageStore['claim']> {
    return this.failIf(StoreOperation.Claim)
      ? Promise.reject(this.error)
      : super.claim(key, request);
  }

  override complete(
    key: string,
    claimToken: string,
    result: Parameters<InMemoryProcessedMessageStore['complete']>[2],
  ): ReturnType<InMemoryProcessedMessageStore['complete']> {
    return this.failIf(StoreOperation.Complete)
      ? Promise.reject(this.error)
      : super.complete(key, claimToken, result);
  }

  override release(
    key: string,
    claimToken: string,
  ): ReturnType<InMemoryProcessedMessageStore['release']> {
    return this.failIf(StoreOperation.Release)
      ? Promise.reject(this.error)
      : super.release(key, claimToken);
  }

  private failIf(operation: StoreOperation): boolean {
    if (operation !== this.operation || this.remaining <= 0) return false;
    this.remaining -= 1;
    return true;
  }
}
