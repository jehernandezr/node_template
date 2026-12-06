import type { CallResolver } from '@platform/internal-api';
import type { CompiledSaga } from './compiled-saga.ts';
import { SagaFlow } from './saga-flow.ts';

/**
 * Base class of a saga. Subclasses declare a unique `type` and describe
 * their steps in `define`. A concrete subclass is the identifier with which
 * a use case starts the saga (`Sagas.start(CreateTenantSaga, ...)`).
 */
export abstract class SagaDefinition<TState = unknown> {
  /** Unique name of the saga, stored with each instance. */
  abstract readonly type: string;

  /**
   * Longest time the saga may run. Once it passes, the saga stops calling forward and undoes every finished step,
   * even while suspended. The validator checks that it, plus the longest suspension of a compensation, fits in the
   * time participants keep the result of a call, so an uncertain step can still be repeated with its key.
   */
  readonly maxLifetimeMs: number = SagaFlow.DEFAULT_MAX_LIFETIME_MS;

  /** Describes the saga's steps. */
  protected abstract define(flow: SagaFlow<TState>): void;

  /**
   * Runs `define` and validates the result. Throws `SagaError` if it is invalid.
   * @param resolver Resolver of the calls.
   * @returns The compiled saga.
   */
  build(resolver: CallResolver): CompiledSaga<TState> {
    const flow = new SagaFlow<TState>(resolver);
    this.define(flow);
    return flow.compile(this.type, this.maxLifetimeMs);
  }
}
