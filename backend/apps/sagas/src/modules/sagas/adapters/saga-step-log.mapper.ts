import type { StepDirection, StepStatus } from '../domain/saga.enum.ts';
import type { StepLogEntry } from '../application/saga-instance.ts';
import { SagaStepLogEntity } from './entities/saga-step-log.entity.ts';

/** Converts between the log entry and its row. Undefined `input`, `output` and `compensationInput` are stored as `null`. */
export class SagaStepLogMapper {
  /**
   * Turns a step log entry into its row.
   * @param entry Step log entry.
   * @returns The row.
   */
  toPersistence(entry: StepLogEntry): SagaStepLogEntity {
    const row = new SagaStepLogEntity();
    row.sagaId = entry.sagaId;
    row.stepIndex = entry.stepIndex;
    row.direction = entry.direction;
    row.callId = entry.callId;
    row.status = entry.status;
    row.idempotencyKey = entry.idempotencyKey;
    row.input = entry.input === undefined ? null : entry.input;
    row.output = entry.output === undefined ? null : entry.output;
    row.errorCode = entry.errorCode;
    row.traceparent = entry.traceparent;
    row.startedAt = entry.startedAt;
    row.finishedAt = entry.finishedAt;
    row.forwardOnly = entry.forwardOnly;
    row.compensationCallId = entry.compensationCallId;
    row.compensationInput =
      entry.compensationInput === undefined ? null : entry.compensationInput;
    row.compensationReady = entry.compensationReady;
    return row;
  }

  /**
   * Rebuilds a step log entry from its row.
   * @param entity Stored row.
   * @returns The entry.
   */
  toDomain(entity: SagaStepLogEntity): StepLogEntry {
    return {
      sagaId: entity.sagaId,
      stepIndex: entity.stepIndex,
      callId: entity.callId,
      direction: entity.direction as StepDirection,
      status: entity.status as StepStatus,
      idempotencyKey: entity.idempotencyKey,
      input: entity.input ?? undefined,
      output: entity.output ?? undefined,
      errorCode: entity.errorCode,
      traceparent: entity.traceparent,
      startedAt: entity.startedAt,
      finishedAt: entity.finishedAt,
      forwardOnly: entity.forwardOnly,
      compensationCallId: entity.compensationCallId,
      compensationInput: entity.compensationInput ?? undefined,
      compensationReady: entity.compensationReady,
    };
  }
}
