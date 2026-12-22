import { Injectable } from '@nestjs/common';
import {
  ListAgreementsRpc,
  PublishAgreementVersionRpc,
  type AgreementList,
  type AgreementVersionView,
  type PublishAgreementVersionInput,
} from '@contracts/agreements';
import { InternalClient, PeerUnavailableError } from '@platform/internal-api';
import { IdGenerator } from '@platform/kernel';
import { RpcOutcomeKind } from '@platform/primitives';
import { AgreementPublishRefusedError } from '../../../shared/errors/agreement-publish-refused.error.ts';
import { AgreementsCatalog } from '../ports/agreements-catalog.ts';

/** `AgreementsCatalog` over the internal calls of the agreements service. */
@Injectable()
export class InternalAgreementsCatalog extends AgreementsCatalog {
  constructor(
    private readonly client: InternalClient,
    private readonly ids: IdGenerator,
  ) {
    super();
  }

  /** @throws PeerUnavailableError if agreements does not answer. */
  override async list(): Promise<AgreementList> {
    const outcome = await this.client.call(
      ListAgreementsRpc,
      {},
      { idempotencyKey: this.ids.next().toString() },
    );
    if (outcome.kind !== RpcOutcomeKind.Success) {
      throw new PeerUnavailableError(ListAgreementsRpc.id, outcome.kind);
    }
    return outcome.value;
  }

  /**
   * @throws AgreementPublishRefusedError if agreements refuses the version.
   * @throws PeerUnavailableError if agreements does not answer.
   */
  override async publish(
    input: PublishAgreementVersionInput,
  ): Promise<AgreementVersionView> {
    const outcome = await this.client.call(PublishAgreementVersionRpc, input, {
      idempotencyKey: this.ids.next().toString(),
    });
    if (outcome.kind === RpcOutcomeKind.Success) {
      return outcome.value;
    }
    if (outcome.kind === RpcOutcomeKind.BusinessError) {
      throw new AgreementPublishRefusedError(input.agreement.key, outcome.code);
    }
    throw new PeerUnavailableError(PublishAgreementVersionRpc.id, outcome.kind);
  }
}
