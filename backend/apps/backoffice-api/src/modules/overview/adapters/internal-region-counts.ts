import { Injectable } from '@nestjs/common';
import { CountTenantsRpc, type TenantCount } from '@contracts/identity';
import { TenantSagaStatus } from '@contracts/platform';
import { ListRegionSagasRpc } from '@contracts/sagas';
import { InternalClient, PeerUnavailableError } from '@platform/internal-api';
import { IdGenerator } from '@platform/kernel';
import { RpcOutcomeKind } from '@platform/primitives';
import { RegionCounts } from '../ports/region-counts.ts';

/** `RegionCounts` over the internal calls of identity and the sagas service. */
@Injectable()
export class InternalRegionCounts extends RegionCounts {
  constructor(
    private readonly client: InternalClient,
    private readonly ids: IdGenerator,
  ) {
    super();
  }

  /** {@inheritDoc RegionCounts.tenants} */
  override async tenants(): Promise<TenantCount> {
    const outcome = await this.client.call(
      CountTenantsRpc,
      {},
      { idempotencyKey: this.ids.next().toString() },
    );
    if (outcome.kind !== RpcOutcomeKind.Success) {
      throw new PeerUnavailableError(CountTenantsRpc.id, outcome.kind);
    }
    return outcome.value;
  }

  /** {@inheritDoc RegionCounts.sagasNeedingIntervention} */
  override async sagasNeedingIntervention(): Promise<number> {
    const outcome = await this.client.call(
      ListRegionSagasRpc,
      {},
      { idempotencyKey: this.ids.next().toString() },
    );
    if (outcome.kind !== RpcOutcomeKind.Success) {
      throw new PeerUnavailableError(ListRegionSagasRpc.id, outcome.kind);
    }
    return outcome.value.sagas.filter(
      (saga) => saga.status === TenantSagaStatus.RequiresIntervention,
    ).length;
  }
}
