import { FixedClock } from '@platform/kernel/test-utils';

import { TenantContext } from '@platform/observability';
import { RecordingLogger } from '@platform/observability/test-utils';
import {
  KeyedDatabaseSet,
  RequestPersistenceContextProvider,
} from '@platform/persistence';
import { ShardedTestDatabase } from '@platform/persistence/test-utils';
import {
  platformCatalogMigrations,
  platformShardMigrations,
  ShardKeyEntity,
  TypeOrmKeyRouteStore,
} from '@platform/adapters-postgres';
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
        entities: [SagaDirectoryEntity, ShardKeyEntity],
        migrations: [
          ...platformCatalogMigrations,
          CreateSagaDirectory1795000000101,
        ],
      },
      ...(rowSecurity
        ? {
            appRole: GrantSagaTestRole1795000999999.APP_ROLE,
            namespace: 'row_security',
          }
        : {}),
    });
  }

  /** The saga log over the two test shards and the test catalog. */
  database(): KeyedDatabaseSet {
    return new KeyedDatabaseSet({
      shards: this.db.sources,
      catalog: this.db.catalog,
      lister: this.db.lister,
      routes: new TypeOrmKeyRouteStore(this.db.catalog),
      clock: new FixedClock(),
      logger: new RecordingLogger(),
    });
  }

  /** A `TypeOrmSagaStore` wired as `SagasModule` does it. */
  createStore(database: KeyedDatabaseSet = this.database()): TypeOrmSagaStore {
    return new TypeOrmSagaStore({
      database,
      context: new RequestPersistenceContextProvider(this.db.requests),
      instances: new SagaInstanceMapper(),
      steps: new SagaStepLogMapper(),
      tenants: new TenantContext(this.db.requests),
    });
  }

  /** Empties the log on both shards, the saga directory and the saga routes. */
  async reset(): Promise<void> {
    await this.db.acrossShards.run(({ dataSource }) =>
      dataSource.query('TRUNCATE "saga"."step_log", "saga"."instances"'),
    );
    const catalog = await this.db.catalog.get();
    await catalog.query('TRUNCATE "saga_directory", "shard_keys"');
  }
}
