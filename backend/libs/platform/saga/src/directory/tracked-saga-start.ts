import type { SagaDefinitionClass } from '../definition/saga-definition-class.ts';

/** A saga that a service starts on behalf of someone who will query it by its id. */
export interface TrackedSagaStart<TState> {
  readonly definition: SagaDefinitionClass<TState>;
  readonly sagaId: string;
  /** Tenant in whose shard the saga's log lives and on whose behalf it calls. */
  readonly tenantId: string;
  /** Who requests the saga: it acts as them and only they can read its status. */
  readonly requestedBy: string;
  readonly state: TState;
  /** Deadline from the start; it can only shorten the saga's lifetime. */
  readonly deadlineMs?: number;
}
