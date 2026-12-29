import {
  TenantSagaDirection,
  TenantSagaStatus,
  PlatformErrorCode,
} from '@contracts/platform';
import {
  DescribeSagaRpc,
  ListRegionSagasRpc,
  SagaType,
  type RegionSaga,
  type RegionSagas,
  type SagaDetailLookup,
} from '@contracts/sagas';
import { RpcHandler, type HandlerResult } from '@platform/internal-api';
import { InProcessInternalApi } from '@platform/internal-api/test-utils';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { RpcOutcome } from '@platform/primitives';
import { InternalRegionSagas } from '../internal-region-sagas.ts';

const ids = new SequentialIdGenerator();
const clock = new FixedClock();

const SAGA: RegionSaga = {
  sagaId: ids.next().toString(),
  tenantId: ids.next().toString(),
  type: SagaType.TenantOnboarding,
  status: TenantSagaStatus.RequiresIntervention,
  direction: TenantSagaDirection.Forward,
  currentStep: 1,
  attempts: 3,
  lastErrorCode: 'BILLING.INVOICES.NOT_FOUND',
  startedAt: clock.now().toISOString(),
  updatedAt: clock.now().toISOString(),
};

/** The sagas service's region list, with one saga. */
class OneSaga extends RpcHandler<typeof ListRegionSagasRpc> {
  override async handle(): Promise<HandlerResult<RegionSagas>> {
    return { outcome: RpcOutcome.success({ sagas: [SAGA] }) };
  }
}

/** The sagas service's detail, which knows only `SAGA`. */
class Detail extends RpcHandler<typeof DescribeSagaRpc> {
  override async handle(input: {
    sagaId: string;
  }): Promise<HandlerResult<SagaDetailLookup>> {
    return {
      outcome: RpcOutcome.success({
        saga:
          input.sagaId === SAGA.sagaId
            ? { ...SAGA, traceId: null, steps: [] }
            : null,
      }),
    };
  }
}

const setup = (): InternalRegionSagas => {
  const api = new InProcessInternalApi({
    clock,
    ids,
    calls: [ListRegionSagasRpc, DescribeSagaRpc],
  });
  api.router.register(ListRegionSagasRpc, new OneSaga());
  api.router.register(DescribeSagaRpc, new Detail());
  return new InternalRegionSagas(api.client, ids);
};

describe('InternalRegionSagas', () => {
  it('lists the sagas of the region and describes one', async () => {
    const sagas = setup();

    expect(await sagas.list()).toEqual({ sagas: [SAGA] });
    expect(await sagas.describe(SAGA.sagaId)).toEqual({
      ...SAGA,
      traceId: null,
      steps: [],
    });
  });

  it('answers not found for a saga the service does not know', async () => {
    await expect(setup().describe(ids.next().toString())).rejects.toMatchObject(
      { code: PlatformErrorCode.ResourceNotFound },
    );
  });
});
