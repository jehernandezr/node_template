import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import {
  ActorType,
  RequestContextStore,
  Redactor,
  Tracing,
} from '@platform/observability';
import { RequestPersistenceContextProvider } from '../request-persistence-context-provider.ts';

const ids = new SequentialIdGenerator();

const TENANT_ID = ids.next().toString();
const USER_ID = 'user-1';
const TRACE_ID = ids.next().toString();

describe('RequestPersistenceContextProvider', () => {
  describe('inside a request context', () => {
    it('copies the tenant, user, actor and normalized trace', () => {
      const store = new RequestContextStore(new Tracing(new Redactor()));
      const provider = new RequestPersistenceContextProvider(store);

      const seen = store.run(
        {
          tenantId: TENANT_ID,
          actorId: USER_ID,
          actorType: ActorType.User,
          userId: USER_ID,
          traceId: TRACE_ID,
        },
        () => ({
          context: provider.current(),
          trace: store.current()?.traceId,
        }),
      );

      expect(seen.context).toMatchObject({
        tenantId: TENANT_ID,
        userId: USER_ID,
        actorId: USER_ID,
        actorType: ActorType.User,
        traceId: expect.stringMatching(/^[0-9a-f]{32}$/),
      });
      expect(seen.context.traceId).toBe(seen.trace);
    });
  });

  describe('outside a request context', () => {
    it('returns an empty context', () => {
      const store = new RequestContextStore(new Tracing(new Redactor()));

      expect(new RequestPersistenceContextProvider(store).current()).toEqual(
        {},
      );
    });
  });
});
