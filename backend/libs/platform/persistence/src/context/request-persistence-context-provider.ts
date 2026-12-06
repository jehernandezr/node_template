import type { RequestContextStore } from '@platform/observability';
import { PersistenceContextProvider } from './persistence-context-provider.ts';
import type { PersistenceContext } from './persistence-context.ts';

/** Takes the context from the observability `RequestContextStore`. */
export class RequestPersistenceContextProvider extends PersistenceContextProvider {
  private static readonly EMPTY: PersistenceContext = Object.freeze({});

  constructor(private readonly store: RequestContextStore) {
    super();
  }

  override current(): PersistenceContext {
    const data = this.store.current();
    if (data === undefined) {
      return RequestPersistenceContextProvider.EMPTY;
    }
    return {
      traceId: data.traceId,
      tenantId: data.tenantId,
      actorId: data.actorId,
      actorType: data.actorType,
      userId: data.userId,
    };
  }
}
