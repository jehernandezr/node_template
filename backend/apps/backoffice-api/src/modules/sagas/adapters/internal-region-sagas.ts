import { Injectable } from '@nestjs/common';
import {
  DescribeSagaRpc,
  ListRegionSagasRpc,
  type RegionSagas as RegionSagasView,
  type SagaDetail,
} from '@contracts/sagas';
import { InternalClient, PeerUnavailableError } from '@platform/internal-api';
import { IdGenerator } from '@platform/kernel';
import { RpcOutcomeKind } from '@platform/primitives';
import { SagaNotFoundError } from '../../../shared/errors/saga-not-found.error.ts';
import { RegionSagas } from '../ports/region-sagas.ts';

/** `RegionSagas` over the internal calls of the sagas service. */
@Injectable()
export class InternalRegionSagas extends RegionSagas {
  constructor(
    private readonly client: InternalClient,
    private readonly ids: IdGenerator,
  ) {
    super();
  }

  /** {@inheritDoc RegionSagas.list} */
  override async list(): Promise<RegionSagasView> {
    const outcome = await this.client.call(
      ListRegionSagasRpc,
      {},
      this.options(),
    );
    if (outcome.kind !== RpcOutcomeKind.Success) {
      throw new PeerUnavailableError(ListRegionSagasRpc.id, outcome.kind);
    }
    return outcome.value;
  }

  /** {@inheritDoc RegionSagas.describe} */
  override async describe(sagaId: string): Promise<SagaDetail> {
    const outcome = await this.client.call(
      DescribeSagaRpc,
      { sagaId },
      this.options(),
    );
    if (outcome.kind !== RpcOutcomeKind.Success) {
      throw new PeerUnavailableError(DescribeSagaRpc.id, outcome.kind);
    }
    if (outcome.value.saga === null) {
      throw new SagaNotFoundError(sagaId);
    }
    return outcome.value.saga;
  }

  private options(): { idempotencyKey: string } {
    return { idempotencyKey: this.ids.next().toString() };
  }
}
