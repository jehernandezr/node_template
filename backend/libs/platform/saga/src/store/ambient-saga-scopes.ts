import type { SagaInstance } from '../model/saga-instance.ts';
import { SagaScopes } from './saga-scopes.ts';

/** A single database: `body` runs as is, without switching partitions. */
export class AmbientSagaScopes extends SagaScopes {
  override run<T>(_instance: SagaInstance, body: () => Promise<T>): Promise<T> {
    return body();
  }
}
