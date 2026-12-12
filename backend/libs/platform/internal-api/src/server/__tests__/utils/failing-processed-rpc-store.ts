import type { Clock, IdGenerator } from '@platform/kernel';
import type { FinalOutcome } from '@platform/primitives';
import { ClaimRequest, ClaimResult } from '@platform/kernel';
import { ProcessedRpcStore } from '../../processed-rpc-store.ts';
import { RecordingProcessedRpcStore } from './recording-processed-rpc-store.ts';

/** Store that fails in the programmed method and delegates the rest to memory. */
export class FailingProcessedRpcStore extends ProcessedRpcStore {
  private readonly inner: RecordingProcessedRpcStore;
  private claimFailure?: { readonly error: unknown };
  private completeFailure?: { readonly error: unknown };
  private releaseFailure?: { readonly error: unknown };

  constructor(clock: Clock, ids: IdGenerator) {
    super();
    this.inner = new RecordingProcessedRpcStore(clock, ids);
  }

  failClaim(error: unknown): this {
    this.claimFailure = { error };
    return this;
  }

  failComplete(error: unknown): this {
    this.completeFailure = { error };
    return this;
  }

  failRelease(error: unknown): this {
    this.releaseFailure = { error };
    return this;
  }

  override async claim(
    key: string,
    request: ClaimRequest,
  ): Promise<ClaimResult<FinalOutcome<unknown>>> {
    if (this.claimFailure !== undefined) {
      throw this.claimFailure.error;
    }
    return this.inner.claim(key, request);
  }

  override async complete(
    key: string,
    claimToken: string,
    result: FinalOutcome<unknown>,
  ): Promise<void> {
    if (this.completeFailure !== undefined) {
      throw this.completeFailure.error;
    }
    return this.inner.complete(key, claimToken, result);
  }

  override renew(
    key: string,
    claimToken: string,
    leaseUntilMs: number,
  ): Promise<boolean> {
    return this.inner.renew(key, claimToken, leaseUntilMs);
  }

  override async release(key: string, claimToken: string): Promise<void> {
    if (this.releaseFailure !== undefined) {
      throw this.releaseFailure.error;
    }
    return this.inner.release(key, claimToken);
  }
}
