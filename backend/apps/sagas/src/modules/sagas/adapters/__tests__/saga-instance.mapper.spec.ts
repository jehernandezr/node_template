import { DurationMs } from '@platform/kernel';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { SagaStatus, StepDirection } from '../../domain/saga.enum.ts';
import { SagaInstanceBuilder } from '../../__tests__/utils/saga-instance-builder.ts';
import { SagaInstanceEntity } from '../entities/saga-instance.entity.ts';
import { SagaInstanceMapper } from '../saga-instance.mapper.ts';

const clock = new FixedClock();
const ids = new SequentialIdGenerator();
const sagas = SagaInstanceBuilder.using(clock, ids);

const TENANT = ids.nth(100).toString();
const LATER = new Date(clock.now().getTime() + DurationMs.Day);

describe('SagaInstanceMapper', () => {
  const mapper = new SagaInstanceMapper();

  it('round trip: toDomain(toPersistence(x)) keeps every field', () => {
    const instance = sagas
      .aSaga()
      .with({
        idempotencyKey: 'key-1',
        status: SagaStatus.Suspended,
        state: { name: 'acme', items: [1, 2] },
        currentStep: 2,
        direction: StepDirection.Compensate,
        version: 7,
        leaseToken: 'node-a:1',
        leaseUntil: LATER,
        nextAttemptAt: LATER,
        attempts: 3,
        suspendedSince: LATER,
        deadlineAt: LATER,
        lastErrorCode: 'PLATFORM.SAGA.UNCERTAIN_OUTCOME',
        lastErrorDetail: 'timeout',
        context: { tenantId: TENANT, actorId: 'user-1', traceparent: 'x' },
        inputDigest: 'digest-1',
      })
      .build();

    const row = mapper.toPersistence(instance, TENANT);
    const back = mapper.toDomain(row);

    expect(back.toProps()).toEqual(instance.toProps());
  });

  it('stores the received tenant and not the one from the instance context', () => {
    const instance = sagas.aSaga().build();

    const row = mapper.toPersistence(instance, TENANT);

    expect(row).toBeInstanceOf(SagaInstanceEntity);
    expect(row.tenantId).toBe(TENANT);
    expect(row.id).toBe(instance.id);
  });

  it('an undefined state is stored as null and comes back as undefined', () => {
    const instance = sagas.aSaga().with({ state: undefined }).build();

    const row = mapper.toPersistence(instance, TENANT);

    expect(row.state).toBeNull();
    expect(mapper.toDomain(row).state).toBeUndefined();
  });

  it('a null context comes back as null', () => {
    const instance = sagas.aSaga().with({ context: null }).build();

    const back = mapper.toDomain(mapper.toPersistence(instance, TENANT));

    expect(back.context).toBeNull();
    expect(back.tenantId).toBeNull();
  });
});
