import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { Redactor } from '../../redaction/redactor.ts';
import { Tracing } from '../../tracing/tracing.ts';
import { ActorType } from '../request-context-store.ts';
import { RequestContextStore } from '../request-context-store.ts';
import { TenantContext } from '../tenant-context.ts';

const ids = new SequentialIdGenerator();

const TENANT_A = ids.next().toString();
const TENANT_B = ids.next().toString();
const TRACE_ID = '0193f1c2000070008000000000000001';

describe('TenantContext', () => {
  describe('inside a request of another tenant', () => {
    it('opens the tenant and the actor and keeps the rest of the context', () => {
      const store = new RequestContextStore(new Tracing(new Redactor()));
      const tenants = new TenantContext(store);

      const seen = store.run(
        {
          tenantId: TENANT_A,
          actorId: 'user-1',
          actorType: ActorType.User,
          traceId: TRACE_ID,
        },
        () =>
          tenants.run({ tenantId: TENANT_B, actorId: 'service-1' }, () =>
            store.current(),
          ),
      );

      expect(seen).toMatchObject({
        tenantId: TENANT_B,
        actorId: 'service-1',
        actorType: ActorType.User,
        traceId: TRACE_ID,
      });
    });

    it('keeps the actor of the request when the entry names none', () => {
      const store = new RequestContextStore(new Tracing(new Redactor()));
      const tenants = new TenantContext(store);

      const seen = store.run({ tenantId: TENANT_A, actorId: 'user-1' }, () =>
        tenants.run({ tenantId: TENANT_B }, () => store.current()),
      );

      expect(seen).toMatchObject({ tenantId: TENANT_B, actorId: 'user-1' });
    });
  });

  describe('outside any request', () => {
    it('opens a context with only the tenant', () => {
      const store = new RequestContextStore(new Tracing(new Redactor()));

      const seen = new TenantContext(store).run({ tenantId: TENANT_B }, () =>
        store.current(),
      );

      expect(seen).toMatchObject({ tenantId: TENANT_B });
    });
  });
});
