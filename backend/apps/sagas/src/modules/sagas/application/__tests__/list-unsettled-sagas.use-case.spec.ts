import {
  RegionSagasSchema,
  SagaDetailLookupSchema,
  SagaStepStatus,
  SagaType,
} from '@contracts/sagas';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import {
  TenantSagaDirection,
  TenantSagaLimits,
  TenantSagasSchema,
  TenantSagaStatus,
} from '@contracts/platform';
import {
  SagaStatus,
  StepDirection,
  StepStatus,
} from '../../domain/saga.enum.ts';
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

  it('lists the unsettled sagas of every tenant with their tenant', async () => {
    const other = ids.nth(200).toString();
    await store.create(
      instances
        .aSaga()
        .with({ id: id(1), context: { tenantId: other }, createdAt: at(1) })
        .build(),
    );

    const view = await sagas.region();

    expect(RegionSagasSchema.parse(view)).toEqual(view);
    expect(view.sagas.map((saga) => [saga.sagaId, saga.tenantId])).toEqual([
      [id(1), other],
    ]);
  });

  it('describes a saga with its trace and its steps', async () => {
    const traceId = '4bf92f3577b34da6a3ce929d0e0e4736';
    const saga = instances
      .aSaga()
      .with({
        id: id(1),
        context: {
          tenantId: TENANT,
          traceparent: `00-${traceId}-00f067aa0ba902b7-01`,
        },
      })
      .build();
    await store.create(saga);
    await store.tryAcquireLease(id(1), 'token', at(60_000), clock.now());
    await store.commitStep({
      instance: saga,
      expectedVersion: 0,
      leaseToken: 'token',
      step: instances.aStep(id(1), 0, {
        status: StepStatus.Failed,
        errorCode: 'BILLING.INVOICES.NOT_FOUND',
        finishedAt: at(10),
      }),
    });

    const view = await sagas.describe(id(1));

    expect(SagaDetailLookupSchema.parse(view)).toEqual(view);
    expect(view.saga?.traceId).toBe(traceId);
    expect(view.saga?.steps).toEqual([
      {
        stepIndex: 0,
        call: 'svc.step0.v1',
        direction: TenantSagaDirection.Forward,
        status: SagaStepStatus.Failed,
        errorCode: 'BILLING.INVOICES.NOT_FOUND',
        startedAt: clock.now().toISOString(),
        finishedAt: at(10).toISOString(),
      },
    ]);
  });

  it('describes a missing saga as null', async () => {
    expect(await sagas.describe(id(9))).toEqual({ saga: null });
  });
});
