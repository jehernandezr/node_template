import {
  PersistenceFeature,
  TenantMaintenanceSession,
  TenantWriteFence,
} from '@platform/persistence';
import { ShardedTestDatabase } from '@platform/persistence/test-utils';
import { ShardKey } from '@platform/sharding';
import { platformShardMigrations } from '../../../platform-database-sets.js';
import {
  platformSagaShardEntities,
  platformSagaShardMigrations,
} from '../../platform-saga-shard-entities.js';
import { SagaInstanceMapper } from '../../saga-instance.mapper.js';
import { SagaStepLogMapper } from '../../saga-step-log.mapper.js';
import { TypeOrmSagaStore } from '../../typeorm-saga-store.js';
import { EnableSagaRowSecurity1795000000002 } from './enable-saga-row-security.migration.js';

/**
 * Test database for the saga log: two shards on real Postgres with the
 * platform migrations and the saga migrations. This way the tests exercise the
 * schema the application deploys. With `rowSecurity`, the `saga` tables also get their row security and the store
 * connects as a role subject to it.
 */
export class SagaTestDatabase {
  readonly db: ShardedTestDatabase;
  readonly feature: PersistenceFeature;

  constructor(rowSecurity = false) {
    this.db = new ShardedTestDatabase({
      shard: {
        entities: [...platformSagaShardEntities],
        migrations: [
          ...platformShardMigrations,
          ...platformSagaShardMigrations,
          ...(rowSecurity ? [EnableSagaRowSecurity1795000000002] : []),
        ],
      },
      catalog: { entities: [], migrations: [] },
      ...(rowSecurity
        ? {
            appRole: EnableSagaRowSecurity1795000000002.APP_ROLE,
            namespace: 'row_security',
          }
        : {}),
    });
    this.feature = new PersistenceFeature({
      key: ShardKey.Tenant,
      entities: [...platformSagaShardEntities],
    });
  }

  /** A `TypeOrmSagaStore` wired as `SagaPostgresModule` does it. */
  createStore(): TypeOrmSagaStore {
    const kit = this.db.kitFor(this.feature);
    return new TypeOrmSagaStore({
      provider: kit.provider,
      feature: this.feature,
      context: kit.context,
      scope: kit.scope,
      acrossShards: this.db.acrossShards,
      maintenance: new TenantMaintenanceSession(new TenantWriteFence()),
      instances: new SagaInstanceMapper(),
      steps: new SagaStepLogMapper(),
    });
  }
}
