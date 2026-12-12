import {
  PersistenceFeature,
  TenantMaintenanceSession,
  TenantWriteFence,
} from '@platform/persistence';
import { TenantContext } from '@platform/observability';
import { ShardedTestDatabase } from '@platform/persistence/test-utils';
import { platformShardMigrations } from '@platform/adapters-postgres';
import { SagaDirectoryEntity } from '../../entities/saga-directory.entity.ts';
import { SagaInstanceEntity } from '../../entities/saga-instance.entity.ts';
import { SagaStepLogEntity } from '../../entities/saga-step-log.entity.ts';
import { CreateSagaSchema1795000000001 } from '../../migrations/1795000000001-create-saga-schema.migration.ts';
import { CreateSagaDirectory1795000000101 } from '../../migrations/catalog/1795000000101-create-saga-directory.migration.ts';
import { SagaInstanceMapper } from '../../saga-instance.mapper.ts';
import { SagaStepLogMapper } from '../../saga-step-log.mapper.ts';
import { TypeOrmSagaStore } from '../../typeorm-saga-store.ts';
import { GrantSagaTestRole1795000999999 } from './grant-saga-test-role.migration.ts';

/**
 * Test database for the saga log: two shards on real Postgres with the
 * platform migrations and the saga migrations. This way the tests exercise the
 * schema the application deploys, row security of the `saga` tables included. With `rowSecurity`, the store connects
 * as a role subject to it instead of the superuser.
 */
export class SagaTestDatabase {
  readonly db: ShardedTestDatabase;
  readonly feature: PersistenceFeature;

  constructor(rowSecurity = false) {
    this.db = new ShardedTestDatabase({
      shard: {
        entities: [SagaInstanceEntity, SagaStepLogEntity],
        migrations: [
          ...platformShardMigrations,
          CreateSagaSchema1795000000001,
          ...(rowSecurity ? [GrantSagaTestRole1795000999999] : []),
        ],
      },
      catalog: {
        entities: [SagaDirectoryEntity],
        migrations: [CreateSagaDirectory1795000000101],
      },
      ...(rowSecurity
        ? {
            appRole: GrantSagaTestRole1795000999999.APP_ROLE,
            namespace: 'row_security',
          }
        : {}),
    });
    this.feature = new PersistenceFeature({
      entities: [SagaInstanceEntity, SagaStepLogEntity],
    });
  }

  /** A `TypeOrmSagaStore` wired as `SagasModule` does it. */
  createStore(homeTenantId?: string): TypeOrmSagaStore {
    const kit = this.db.kitFor(this.feature);
    return new TypeOrmSagaStore({
      provider: kit.provider,
      context: kit.context,
      acrossShards: this.db.acrossShards,
      maintenance: new TenantMaintenanceSession(new TenantWriteFence()),
      instances: new SagaInstanceMapper(),
      steps: new SagaStepLogMapper(),
      tenants: new TenantContext(this.db.requests),
      ...(homeTenantId === undefined ? {} : { homeTenantId }),
    });
  }
}
