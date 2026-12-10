import type { CallDefinition } from '@contracts/platform';
import { DurationMs } from '@platform/kernel';
import type {
  CallMetadata,
  CallResolver,
  ContractRegistry,
} from '@platform/internal-api';
import type { z } from 'zod';
import { SagaIssueCode } from './saga.enum.ts';
import { SagaError, SagaErrorCode } from './saga-error.ts';
import type { ForwardEntry } from './saga-instance.ts';

/** How one step builds its input, applies its output and builds its compensation input. */
export interface SagaStepOptions<TState, TIn, TOut> {
  /** Builds the step input from the state. Defaults to `undefined`. */
  readonly input?: (state: TState) => TIn;
  /** Applies the output to a copy of the state, which the saga then saves. */
  readonly onSuccess?: (state: TState, output: TOut) => void;
  /** Builds the compensation input. Defaults to the input recorded going forward. */
  readonly compensationInput?: (
    state: TState,
    forward: ForwardEntry,
  ) => unknown;
  /**
   * `transient-failure` reasons that say the participant made progress and asks for another call; the step repeats
   * without spending suspensions.
   */
  readonly progressOn?: readonly string[];
  /**
   * Retried until it completes and never undone; a failure that retrying does not fix asks for intervention. Only the
   * last steps of a saga can be forward-only, and their calls must be idempotent.
   */
  readonly forwardOnly?: boolean;
}

/** A step of a saga, ready to run. */
export interface SagaStep<TState> {
  readonly index: number;
  readonly callId: string;
  /** Compensation call; `null` for forward-only and read-only steps, which are skipped when compensating. */
  readonly compensationCallId: string | null;
  readonly forwardOnly: boolean;
  readonly definition: CallDefinition;
  readonly progressReasons: ReadonlySet<string>;
  input(state: TState): unknown;
  onSuccess(state: TState, output: unknown): void;
  compensationInput(state: TState, forward: ForwardEntry): unknown;
}

/** Issue found when validating a saga against the contracts. */
export interface SagaIssue {
  readonly code: SagaIssueCode;
  readonly sagaType: string;
  readonly stepIndex?: number;
  readonly callId?: string;
  readonly message: string;
}

/** Limits a saga is validated against at startup. */
export interface SagaLimits {
  /** Budget of each step call. */
  readonly maxStepDurationMs: number;
  /** Calls the engine can call; without it the compensations cannot be looked up. */
  readonly contracts?: ContractRegistry;
  /** Longest `maxLifetimeMs` a saga may declare; without it, it is not checked. */
  readonly lifetimeLimitMs?: number;
}

/** Concrete class of a saga, by which a use case starts it. */
export type SagaClass<TState> = abstract new (...args: never[]) => Saga<TState>;

/** Input that a step builds for a call: what the client accepts. */
export type StepInputOf<D extends CallDefinition> = z.input<D['input']>;

/** Output that a step receives from a call: the already parsed output. */
export type StepOutputOf<D extends CallDefinition> = z.output<D['output']>;

/** A step as `define` declares it, before it is compiled. */
interface StepDraft {
  readonly call: CallDefinition;
  readonly options: SagaStepOptions<unknown, unknown, unknown>;
}

/**
 * A saga: a list of steps, each a contract call with its compensation, over a JSON state. A subclass declares its
 * `type` and its steps in `define` with `this.step(Call, { input, compensationInput })`; every step is undone when the
 * saga fails, except the forward-only steps at its end. `SagaManager` starts, runs, persists and recovers it.
 *
 * ```ts
 * class CreateTenantSaga extends Saga<CreateTenantState> {
 *   readonly type = IdentitySaga.TenantOnboarding;
 *   protected define(): void {
 *     this.step(CreateTenantCall, { input: (s) => s.tenant, compensationInput: (s) => ({ tenantId: s.tenant.id }) });
 *     this.step(ActivateTenantCall, { input: (s) => ({ tenantId: s.tenant.id }) });
 *   }
 * }
 * ```
 */
export abstract class Saga<TState = unknown> {
  /** Default `maxLifetimeMs` of a saga: one day. */
  static readonly DEFAULT_MAX_LIFETIME_MS = DurationMs.Day;

  /** Unique name of the saga, stored with each instance. */
  abstract readonly type: string;

  /**
   * Longest time the saga may run. Once it passes, the saga stops calling forward and undoes every finished step,
   * even while suspended; it must fit in the time participants keep the result of a call.
   */
  readonly maxLifetimeMs: number = Saga.DEFAULT_MAX_LIFETIME_MS;

  private drafts: StepDraft[] | undefined;
  private compiled: readonly SagaStep<unknown>[] | undefined;

  /** Declares the steps with `this.step`. */
  protected abstract define(): void;

  /**
   * Adds a step that calls a contract's call; its compensation is the contract's `compensatedBy`, and read-only calls
   * have none. The input and output types come from the call's schemas.
   * @param call Call contract.
   * @param options Input, output and compensation builders.
   * @returns The saga, to chain the next step.
   */
  protected step<D extends CallDefinition>(
    call: D,
    options: SagaStepOptions<TState, StepInputOf<D>, StepOutputOf<D>> = {},
  ): this {
    if (this.drafts === undefined) {
      throw new SagaError(
        SagaErrorCode.InvalidDefinition,
        `Saga "${this.type}" declares its steps only inside define`,
      );
    }
    this.drafts.push({
      call,
      options: options as unknown as SagaStepOptions<unknown, unknown, unknown>,
    });
    return this;
  }

  /**
   * The compiled steps. Throws if `compile` did not run.
   * @returns The steps.
   */
  get steps(): readonly SagaStep<TState>[] {
    if (this.compiled === undefined) {
      throw new SagaError(
        SagaErrorCode.InvalidConfiguration,
        `Saga "${this.type}" is not compiled`,
      );
    }
    return this.compiled;
  }

  /** Index of the first forward-only step, or the number of steps if there is none. */
  get forwardOnlyFrom(): number {
    const first = this.steps.findIndex((step) => step.forwardOnly);
    return first === -1 ? this.steps.length : first;
  }

  /**
   * Runs `define` once and checks the order of its steps: a step that changes data and is not forward-only has a
   * compensation; a forward-only step is idempotent and no undoable step follows it.
   * @param resolver Resolver of the calls.
   * @returns The saga.
   * @throws SagaError `InvalidDefinition`, `MissingCompensation`.
   */
  compile(resolver: CallResolver): this {
    if (this.compiled !== undefined) return this;
    this.drafts = [];
    this.define();
    const drafts = this.drafts;
    this.drafts = undefined;
    if (drafts.length === 0) {
      throw new SagaError(
        SagaErrorCode.InvalidDefinition,
        `Saga "${this.type}" declares no steps`,
      );
    }
    const firstForwardOnly = drafts.findIndex(
      (draft) => draft.options.forwardOnly === true,
    );
    const forwardOnlyFrom =
      firstForwardOnly === -1 ? drafts.length : firstForwardOnly;
    this.compiled = drafts.map((draft, index) =>
      this.compileStep(resolver, draft, index, forwardOnlyFrom),
    );
    return this;
  }

  /**
   * Checks the compiled saga against the contracts: every call and compensation is registered, each compensation is
   * its contract's `compensatedBy`, forward-only steps and compensations are idempotent, each call fits in
   * `maxStepDurationMs` and `maxLifetimeMs` fits in `lifetimeLimitMs`.
   * @param resolver Resolver of the calls.
   * @param limits Limits to check against.
   * @returns The issues; empty when valid.
   */
  issues(resolver: CallResolver, limits: SagaLimits): SagaIssue[] {
    const lifetime =
      limits.lifetimeLimitMs !== undefined &&
      this.maxLifetimeMs > limits.lifetimeLimitMs
        ? [
            {
              code: SagaIssueCode.LifetimeExceedsRetention,
              sagaType: this.type,
              message: `Saga "${this.type}": maxLifetimeMs (${this.maxLifetimeMs} ms) exceeds ${limits.lifetimeLimitMs} ms, the time participants keep a call's result minus the longest suspension`,
            },
          ]
        : [];
    return [
      ...lifetime,
      ...this.compile(resolver).steps.flatMap((step) =>
        this.stepIssues(resolver, limits, step),
      ),
    ];
  }

  private compileStep(
    resolver: CallResolver,
    { call, options }: StepDraft,
    index: number,
    forwardOnlyFrom: number,
  ): SagaStep<unknown> {
    const forwardOnly = options.forwardOnly === true;
    const { metadata } = resolver.resolve(call);
    const compensatedBy = metadata.compensation();
    const where = `Step ${index} (${call.id}) of saga "${this.type}"`;
    if (index > forwardOnlyFrom && !forwardOnly) {
      throw new SagaError(
        SagaErrorCode.InvalidDefinition,
        `${where} can be undone but follows a forward-only step`,
      );
    }
    if (!forwardOnly && metadata.mutating && compensatedBy === null) {
      throw new SagaError(
        SagaErrorCode.MissingCompensation,
        `${where} changes data and has no compensation`,
      );
    }
    if (forwardOnly && !call.idempotent) {
      throw new SagaError(
        SagaErrorCode.InvalidDefinition,
        `${where} is forward-only and is not idempotent`,
      );
    }
    return {
      index,
      callId: call.id,
      compensationCallId: forwardOnly ? null : compensatedBy,
      forwardOnly,
      definition: call,
      progressReasons: new Set(options.progressOn ?? []),
      input: options.input ?? (() => undefined),
      onSuccess: options.onSuccess ?? (() => undefined),
      compensationInput:
        options.compensationInput ??
        ((_state: unknown, forward: ForwardEntry) => forward.input),
    };
  }

  private stepIssues(
    resolver: CallResolver,
    limits: SagaLimits,
    step: SagaStep<unknown>,
  ): SagaIssue[] {
    const issues: SagaIssue[] = [];
    const at = (code: SagaIssueCode, callId: string, message: string): void => {
      issues.push({
        code,
        sagaType: this.type,
        stepIndex: step.index,
        callId,
        message: `Saga "${this.type}", step ${step.index} (${callId}): ${message}`,
      });
    };
    const checkBudget = (callId: string, metadata: CallMetadata): void => {
      const budget = metadata.callBudgetMs();
      if (budget > limits.maxStepDurationMs) {
        at(
          SagaIssueCode.StepBudgetExceeded,
          callId,
          `a call can take ${budget} ms (attempts and backoffs), above maxStepDurationMs (${limits.maxStepDurationMs} ms)`,
        );
      }
    };
    const { contracts } = limits;
    const registered = contracts?.get(step.callId);
    if (contracts !== undefined && registered === undefined) {
      at(
        SagaIssueCode.UnregisteredCall,
        step.callId,
        'the call is not registered',
      );
    }
    const metadata =
      registered?.metadata ?? resolver.resolve(step.definition).metadata;
    if (step.forwardOnly && !metadata.idempotent) {
      at(
        SagaIssueCode.NotIdempotentForwardOnly,
        step.callId,
        'is forward-only and is not idempotent',
      );
    }
    if (!step.forwardOnly) {
      const expected = metadata.compensation();
      if (metadata.mutating && expected === null) {
        at(
          SagaIssueCode.MissingCompensation,
          step.callId,
          'changes data and its contract declares no compensation',
        );
      } else if (expected !== step.compensationCallId) {
        at(
          SagaIssueCode.CompensationMismatch,
          step.callId,
          `is compensated by "${step.compensationCallId}", but its contract says "${expected}"`,
        );
      }
    }
    checkBudget(step.callId, metadata);
    const compensationId = step.compensationCallId;
    if (compensationId !== null && contracts !== undefined) {
      const compensation = contracts.get(compensationId);
      if (compensation === undefined) {
        at(
          SagaIssueCode.UnregisteredCompensation,
          compensationId,
          'the compensation is not registered',
        );
      } else {
        if (!compensation.metadata.idempotent) {
          at(
            SagaIssueCode.NotIdempotentCompensation,
            compensationId,
            'the compensation is not idempotent',
          );
        }
        checkBudget(compensationId, compensation.metadata);
      }
    }
    return issues;
  }
}
