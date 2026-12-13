import type { RequestContextStore } from '@platform/observability';
import type { SagaInstance } from '../../../application/saga-instance.ts';
import { InMemorySagaStore } from './in-memory-saga-store.ts';

/** In-memory saga store that records the tenant of the request context each instance is created in. */
export class ContextRecordingSagaStore extends InMemorySagaStore {
  readonly createdIn: (string | undefined)[] = [];

  constructor(private readonly context: RequestContextStore) {
    super();
  }

  override async create(instance: SagaInstance): Promise<void> {
    this.createdIn.push(this.context.current()?.tenantId);
    await super.create(instance);
  }
}
