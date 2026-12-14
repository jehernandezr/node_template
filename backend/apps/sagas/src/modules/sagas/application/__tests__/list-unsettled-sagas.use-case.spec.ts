import { SagaType } from '@contracts/sagas';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import {
  TenantSagaDirection,
  TenantSagaLimits,
  TenantSagasSchema,
  TenantSagaStatus,
} from '@contracts/platform';
import { SagaStatus, StepDirection } from '../../domain/saga.enum.ts';
import { ListUnsettledSagasUseCase } from '../list-unsettled-sagas.use-case.ts';
import { InMemorySagaStore } from '../../__tests__/utils/stores/in-memory-saga-store.ts';
import { SagaInstanceBuilder } from '../../__tests__/utils/saga-instance-builder.ts';

const clock = new FixedClock();
const ids = new SequentialIdGenerator();
const instances = SagaInstanceBuilder.using(clock, ids);

const TENANT = ids.nth(100).toString();
const id = (n: number): string =>
  `0193f1c2-0000-7000-8000-${String(n).padStart(12, '0')}`;
const at = (offsetMs: number): Date =>
  new Date(clock.now().getTime() + offsetMs);

describe('ListUnsettledSagasUseCase', () => {
  let store: InMemorySagaStore;
  let sagas: ListUnsettledSagasUseCase;

  beforeEach(() => {
    store = new InMemorySagaStore();
    sagas = new ListUnsettledSagasUseCase(store);
  });

  it('describes the unsettled sagas of the tenant in the contract shape', async () => {
    await store.create(
      instances
        .aSaga()
        .with({
          id: id(1),
          status: SagaStatus.CompensationFailed,
          direction: StepDirection.Compensate,
          currentStep: 2,
          attempts: 3,
          lastErrorCode: 'BILLING.INVOICES.NOT_FOUND',
          createdAt: at(1_000),
          updatedAt: at(5_000),
        })
        .build(),
    );
    await store.create(
      instances
        .aSaga()
        .with({ id: id(2), status: SagaStatus.Completed })
        .build(),
    );

    const view = await sagas.execute({ tenantId: TENANT });

    expect(TenantSagasSchema.parse(view)).toEqual(view);
    expect(view).toEqual({
      tenantId: TENANT,
      sagas: [
        {
          sagaId: id(1),
          type: SagaType.TenantOnboarding,
          status: TenantSagaStatus.CompensationFailed,
          direction: TenantSagaDirection.Compensate,
          currentStep: 2,
          attempts: 3,
          lastErrorCode: 'BILLING.INVOICES.NOT_FOUND',
          startedAt: at(1_000).toISOString(),
          updatedAt: at(5_000).toISOString(),
        },
      ],
    });
  });

  it('lists at most the contract limit', async () => {
    for (let n = 1; n <= TenantSagaLimits.maxListed + 1; n += 1) {
      await store.create(
        instances
          .aSaga()
          .with({ id: id(n), createdAt: at(n) })
          .build(),
      );
    }

    const view = await sagas.execute({ tenantId: TENANT });

    expect(view.sagas).toHaveLength(TenantSagaLimits.maxListed);
    expect(view.sagas[0]?.sagaId).toBe(id(TenantSagaLimits.maxListed + 1));
  });
});
