import { DurationMs } from '@platform/kernel';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { StepDirection, StepStatus } from '../../domain/saga.enum.ts';
import { SagaInstanceBuilder } from '../../__tests__/utils/saga-instance-builder.ts';
import { SagaStepLogMapper } from '../saga-step-log.mapper.ts';

const clock = new FixedClock();
const ids = new SequentialIdGenerator();
const sagas = SagaInstanceBuilder.using(clock, ids);

const ID = sagas.sagaId;
const LATER = new Date(clock.now().getTime() + DurationMs.Day);

describe('SagaStepLogMapper', () => {
  const mapper = new SagaStepLogMapper();

  it('round trip of a completed entry', () => {
    const entry = sagas.aStep(ID, 1, {
      status: StepStatus.Succeeded,
      output: { id: 'a-1' },
      errorCode: null,
      traceparent: '00-abc-def-01',
      finishedAt: LATER,
    });

    const back = mapper.toDomain(mapper.toPersistence(entry));

    expect(back).toEqual(entry);
  });

  it('undefined input and output are stored as null and come back as undefined', () => {
    const entry = sagas.aStep(ID, 0, { input: undefined });

    const row = mapper.toPersistence(entry);
    const back = mapper.toDomain(row);

    expect(row.input).toBeNull();
    expect(row.output).toBeNull();
    expect(back.input).toBeUndefined();
    expect(back.output).toBeUndefined();
  });

  it('keeps the recorded compensation and stores an unbuilt input as null', () => {
    const built = sagas.aStep(ID, 0, {
      forwardOnly: true,
      compensationCallId: 'svc.undo0.v1',
      compensationInput: { id: 'a-1' },
      compensationReady: true,
    });
    const unbuilt = sagas.aStep(ID, 1, {
      compensationInput: undefined,
      compensationReady: false,
    });

    const row = mapper.toPersistence(unbuilt);

    expect(mapper.toDomain(mapper.toPersistence(built))).toEqual(built);
    expect(row.compensationInput).toBeNull();
    expect(row.compensationReady).toBe(false);
    expect(mapper.toDomain(row)).toEqual(unbuilt);
  });

  it('keeps the compensation direction and the failure status', () => {
    const entry = sagas.aStep(ID, 2, {
      direction: StepDirection.Compensate,
      status: StepStatus.Uncertain,
      errorCode: 'PLATFORM.SAGA.UNCERTAIN_OUTCOME',
    });

    const back = mapper.toDomain(mapper.toPersistence(entry));

    expect(back.direction).toBe(StepDirection.Compensate);
    expect(back.status).toBe(StepStatus.Uncertain);
    expect(back.errorCode).toBe('PLATFORM.SAGA.UNCERTAIN_OUTCOME');
  });

  it('writes the RPC id only to call_id and reads it from there', () => {
    const entry = sagas.aStep(ID, 0);

    const row = mapper.toPersistence(entry);

    expect(row.callId).toBe(entry.callId);
    expect(mapper.toDomain(row).callId).toBe(entry.callId);
  });
});
