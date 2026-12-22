import {
  CheckPendingAgreementsRpc,
  type AgreementType,
  type PendingAgreement,
} from '@contracts/agreements';
import {
  PeerUnavailableError,
  type InternalClient,
} from '@platform/internal-api';
import type { IdGenerator } from '@platform/kernel';
import { RpcOutcomeKind } from '@platform/primitives';
import {
  AgreementChecker,
  type AgreementCheckSubject,
} from './agreement-checker.ts';

/**
 * Agreements through `agreements.pending.check.v1` on every call, without a cache: an acceptance or a withdrawal takes
 * effect on the next request.
 */
export class RpcAgreementChecker extends AgreementChecker {
  constructor(
    private readonly client: InternalClient,
    private readonly ids: IdGenerator,
  ) {
    super();
  }

  /** @throws PeerUnavailableError if agreements does not answer. */
  override async pending(
    subject: AgreementCheckSubject,
    types: readonly AgreementType[],
  ): Promise<readonly PendingAgreement[]> {
    const outcome = await this.client.call(
      CheckPendingAgreementsRpc,
      { ...subject, roles: [...subject.roles], types: [...types] },
      { idempotencyKey: this.ids.next().toString() },
    );
    if (outcome.kind !== RpcOutcomeKind.Success) {
      throw new PeerUnavailableError(
        CheckPendingAgreementsRpc.id,
        outcome.kind,
      );
    }
    return outcome.value.items;
  }
}
