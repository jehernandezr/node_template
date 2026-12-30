import { CountTenantsRpc, type TenantCount } from '@contracts/identity';
import { TenantSagaDirection, TenantSagaStatus } from '@contracts/platform';
import {
  ListRegionSagasRpc,
  SagaType,
  type RegionSaga,
  type RegionSagas,
} from '@contracts/sagas';
import { RpcHandler, type HandlerResult } from '@platform/internal-api';
import { InProcessInternalApi } from '@platform/internal-api/test-utils';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { InMemoryDeadLetterQueues } from '@platform/messaging';
import { RpcOutcome } from '@platform/primitives';
import { InternalRegionCounts } from '../../adapters/internal-region-counts.ts';
import { OverviewUseCase } from '../../application/overview.use-case.ts';
import { OverviewController } from '../overview.controller.ts';

const ids = new SequentialIdGenerator();
const clock = new FixedClock();

const saga = (status: TenantSagaStatus): RegionSaga => ({
  sagaId: ids.next().toString(),
  tenantId: ids.next().toString(),
  type: SagaType.TenantOnboarding,
  status,
  direction: TenantSagaDirection.Forward,
  currentStep: 1,
  attempts: 1,
  lastErrorCode: null,
  startedAt: clock.now().toISOString(),
  updatedAt: clock.now().toISOString(),
});

/** Identity with three tenants, one shard missing. */
class ThreeTenants extends RpcHandler<typeof CountTenantsRpc> {
  override async handle(): Promise<HandlerResult<TenantCount>> {
    return { outcome: RpcOutcome.success({ tenants: 3, partial: true }) };
  }
}

/** The sagas service with one running saga and two that wait for a person. */
class Sagas extends RpcHandler<typeof ListRegionSagasRpc> {
  override async handle(): Promise<HandlerResult<RegionSagas>> {
    return {
      outcome: RpcOutcome.success({
        sagas: [
          saga(TenantSagaStatus.Running),
          saga(TenantSagaStatus.RequiresIntervention),
          saga(TenantSagaStatus.RequiresIntervention),
        ],
      }),
    };
  }
}

describe('OverviewController', () => {
  it('counts the tenants, the sagas that need a person and the dead-lettered messages', async () => {
    const api = new InProcessInternalApi({
      clock,
      ids,
      calls: [CountTenantsRpc, ListRegionSagasRpc],
    });
    api.router.register(CountTenantsRpc, new ThreeTenants());
    api.router.register(ListRegionSagasRpc, new Sagas());
    const message = {
      messageId: 'm-1',
      type: null,
      error: null,
      errorCode: null,
      receiveCount: 5,
      sentAt: clock.now().toISOString(),
    };
    const queues = new InMemoryDeadLetterQueues()
      .hold('billing', message, { ...message, messageId: 'm-2' })
      .hold('identity', { ...message, messageId: 'm-3' });
    const controller = new OverviewController(
      new OverviewUseCase(new InternalRegionCounts(api.client, ids), queues),
    );

    await expect(controller.getOverview()).resolves.toEqual({
      tenants: 3,
      tenantsPartial: true,
      sagasNeedingIntervention: 2,
      deadLetterMessages: 3,
    });
  });
});
