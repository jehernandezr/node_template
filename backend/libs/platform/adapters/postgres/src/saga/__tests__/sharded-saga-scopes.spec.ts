import {
  Redactor,
  RequestContextStore,
  TenantContext,
  Tracing,
} from '@platform/observability';
import { PersistenceErrorCode } from '@platform/persistence';
import { ShardedTestDatabase } from '@platform/persistence/test-utils';
import { SagaInstanceBuilder } from '@platform/saga/test-utils';
import { ShardedSagaScopes } from '../sharded-saga-scopes.ts';

/** Saga scopes over their own request context, which the test reads. */
class ScopesHarness {
  readonly context = new RequestContextStore(new Tracing(new Redactor()));
  readonly scopes = new ShardedSagaScopes(new TenantContext(this.context));
}

describe('ShardedSagaScopes', () => {
  it('rejects an instance without a tenant with PersistenceTenantRequired', async () => {
    const { scopes } = new ScopesHarness();
    const instance = SagaInstanceBuilder.aSaga()
      .with({ context: null })
      .build();

    await expect(scopes.run(instance, async () => 1)).rejects.toMatchObject({
      code: PersistenceErrorCode.TenantRequired,
    });
  });

  it('runs body with the instance tenant in the request context', async () => {
    const { context, scopes } = new ScopesHarness();
    const instance = SagaInstanceBuilder.aSaga()
      .with({ context: { tenantId: ShardedTestDatabase.TENANT_B } })
      .build();

    const seen = await context.run(
      { tenantId: ShardedTestDatabase.TENANT_A },
      () => scopes.run(instance, async () => context.current()?.tenantId),
    );

    expect(seen).toBe(ShardedTestDatabase.TENANT_B);
  });

  it('returns what body returns', async () => {
    const { scopes } = new ScopesHarness();
    const instance = SagaInstanceBuilder.aSaga()
      .with({ context: { tenantId: ShardedTestDatabase.TENANT_A } })
      .build();

    await expect(scopes.run(instance, async () => 42)).resolves.toBe(42);
  });
});
