import type { SagaDefinitionClass } from '../definition/saga-definition-class.ts';
import type { SagaRegistry } from '../definition/saga-registry.ts';
import type { SagaInstance } from '../model/saga-instance.ts';
import type { SagaEngine } from './saga-engine.ts';
import type { StartOptions } from './start-options.ts';

/**
 * What a use case injects to start a saga by its class:
 * `await this.sagas.start(CreateTenantSaga, state, { idempotencyKey })`.
 */
export class Sagas {
  constructor(
    private readonly engine: SagaEngine,
    private readonly registry: SagaRegistry,
  ) {}

  /**
   * Starts the `definition` saga with `state` and runs it until it pauses or finishes.
   * @param definition Saga definition class.
   * @param state Initial state.
   * @param options Idempotency key, context and deadline.
   * @returns The instance.
   * @throws SagaError `UnknownDefinition` if the class is not registered with `SagaModule.forFeature`.
   */
  start<TState>(
    definition: SagaDefinitionClass<TState>,
    state: TState,
    options?: StartOptions,
  ): Promise<SagaInstance> {
    return this.engine.start(this.registry.typeOf(definition), state, options);
  }

  /**
   * The type a definition class was registered with.
   * @param definition Saga definition class.
   * @returns The type.
   * @throws SagaError `UnknownDefinition` if the class is not registered with `SagaModule.forFeature`.
   */
  typeOf<TState>(definition: SagaDefinitionClass<TState>): string {
    return this.registry.typeOf(definition);
  }
}
