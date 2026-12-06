import type { FinalOutcome } from '@platform/primitives';
import { ClaimRequest, ClaimResult } from '@platform/kernel';
import { InMemoryProcessedCallStore } from '../../../__tests__/utils/in-memory-processed-call-store.ts';

/** In-memory store that records each `claim` received, to verify the key and the lease. */
export class RecordingProcessedCallStore extends InMemoryProcessedCallStore {
  readonly claims: Array<{ key: string; request: ClaimRequest }> = [];

  override claim(
    key: string,
    request: ClaimRequest,
  ): Promise<ClaimResult<FinalOutcome<unknown>>> {
    this.claims.push({ key, request });
    return super.claim(key, request);
  }
}
