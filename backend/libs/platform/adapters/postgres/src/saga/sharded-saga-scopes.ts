import type { TenantContext } from '@platform/observability';
import { PersistenceError, PersistenceErrorCode } from '@platform/persistence';
import { SagaScopes, type SagaInstance } from '@platform/saga';

/** Runs the work of a saga with its tenant in the request context, which the store and its steps route by. */
export class ShardedSagaScopes extends SagaScopes {
  constructor(private readonly tenants: TenantContext) {
    super();
  }

  /**
   * Opens the instance tenant while `body` runs. This way a recovery, which has no request, reaches the same shard
   * where the saga lives.
   * @throws PersistenceError `PersistenceTenantRequired` if the instance has no tenant.
   */
  override async run<T>(
    instance: SagaInstance,
    body: () => Promise<T>,
  ): Promise<T> {
    const tenantId = instance.tenantId;
    if (tenantId === null) {
      throw new PersistenceError(
        PersistenceErrorCode.TenantRequired,
        'The saga has no tenant to route it',
      );
    }
    return this.tenants.run({ tenantId }, body);
  }
}
