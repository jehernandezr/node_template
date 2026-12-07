import type { CallDefinition } from '@contracts/platform';
import { DurationMs } from '@platform/kernel';
import type { CallResolver } from '@platform/internal-api';
import { SagaError } from '../errors/saga-error.ts';
import { SagaErrorCode } from '../errors/saga-error-code.enum.ts';
import type { CompiledSaga } from './compiled-saga.ts';
import type { CompiledStep } from './compiled-step.ts';
import type { ForwardEntry } from './forward-entry.ts';
import { StepConfig } from './step-config.ts';
import type { StepDraft } from './step-draft.ts';
import type { StepInputOf, StepOutputOf } from './step-types.ts';

/**
 * Fluent builder used inside `SagaDefinition.define`. Every step is undone when the saga fails, except the
 * forward-only steps (`forwardOnly()`), which can only be the last ones.
 */
export class SagaFlow<TState> {
  /** Default `maxLifetimeMs` of a saga: one day. */
  static readonly DEFAULT_MAX_LIFETIME_MS = DurationMs.Day;

  private readonly drafts: StepDraft<TState>[] = [];

  constructor(private readonly resolver: CallResolver) {}

  /**
   * Adds a step that calls a contract's call. Its compensation is
   * the contract's `compensatedBy`; `Compensation.None` and read-only
   * calls have none. The input and output types come from their schemas.
   * @param call Call contract.
   * @returns The step config.
   */
  step<D extends CallDefinition>(
    call: D,
  ): StepConfig<TState, StepInputOf<D>, StepOutputOf<D>> {
    const draft: StepDraft<TState> = { call };
    this.drafts.push(draft);
    return new StepConfig<TState, StepInputOf<D>, StepOutputOf<D>>(this, draft);
  }

  /**
   * Validates the flow and freezes it into a compiled saga:
   * - a step that changes data and is not forward-only declares a compensation;
   * - a forward-only step is never compensated, its call is idempotent (it is retried until it completes) and no
   *   undoable step follows it.
   * @internal Called by `SagaDefinition.build()`.
   * @param type Saga type.
   * @param maxLifetimeMs Longest time the saga may run; one day by default.
   * @returns The compiled saga.
   */
  compile(
    type: string,
    maxLifetimeMs: number = SagaFlow.DEFAULT_MAX_LIFETIME_MS,
  ): CompiledSaga<TState> {
    if (this.drafts.length === 0) {
      throw new SagaError(
        SagaErrorCode.InvalidDefinition,
        `Saga "${type}" declares no steps`,
      );
    }
    const first = this.drafts.findIndex((draft) => draft.forwardOnly === true);
    const forwardOnlyFrom = first === -1 ? this.drafts.length : first;
    const steps = this.drafts.map((draft, index): CompiledStep<TState> => {
      const forwardOnly = draft.forwardOnly === true;
      const call = draft.call;
      const { metadata } = this.resolver.resolve(call);
      const compensatedBy = metadata.compensation();
      if (index > forwardOnlyFrom && !forwardOnly) {
        throw new SagaError(
          SagaErrorCode.InvalidDefinition,
          `Step ${index} (${call.id}) of saga "${type}" can be undone but follows a forward-only step`,
        );
      }
      if (!forwardOnly && metadata.mutating && compensatedBy === null) {
        throw new SagaError(
          SagaErrorCode.MissingCompensation,
          `Step ${index} (${call.id}) of saga "${type}" changes data and has no compensation`,
        );
      }
      if (forwardOnly && !call.idempotent) {
        throw new SagaError(
          SagaErrorCode.InvalidDefinition,
          `Step ${index} (${call.id}) of saga "${type}" is forward-only and is not idempotent`,
        );
      }
      return {
        index,
        callId: call.id,
        compensationCallId: forwardOnly ? null : compensatedBy,
        forwardOnly,
        definition: call,
        progressReasons: new Set(draft.progressReasons ?? []),
        input: draft.input ?? (() => undefined),
        onSuccess: draft.onSuccess ?? (() => undefined),
        compensationInput:
          draft.compensationInput ??
          ((_state: TState, forward: ForwardEntry) => forward.input),
      };
    });
    return { type, steps, forwardOnlyFrom, maxLifetimeMs };
  }
}
