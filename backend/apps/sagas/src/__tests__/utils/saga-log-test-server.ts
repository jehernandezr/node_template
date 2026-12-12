import type { ConfigEnv } from '@platform/config';
import { MigrationTarget } from '@platform/service';
import { ServiceMigrator } from '@platform/service/nest';
import {
  ServiceTestServers,
  type TestServer,
} from '@platform/service/test-utils';
import { sagasService } from '../../sagas.service.ts';

/**
 * The saga log of the `sagas` service on the shared PostgreSQL of the tests: its catalog and two shards, migrated
 * with the service's migrations and registered in the catalog. A service that runs sagas starts it next to itself
 * and reads `SAGA_LOG_DB_*` from `environment`.
 */
export class SagaLogTestServer implements TestServer {
  private readonly servers = new ServiceTestServers(sagasService.name);

  /** Creates and migrates the saga log databases. */
  async start(): Promise<void> {
    await this.servers.start();
    const migrator = new ServiceMigrator();
    await this.servers.migrateFromTemplates(
      {
        catalog: sagasService.migrations.catalog.migrations,
        shard: sagasService.migrations.shard.migrations,
      },
      async (env, registerShards) => {
        await migrator.run(sagasService, MigrationTarget.Catalog, { env });
        await registerShards();
        await migrator.run(sagasService, MigrationTarget.Shards, { env });
      },
    );
    await this.servers.registerShards();
  }

  /** Drops the saga log databases. */
  stop(): Promise<void> {
    return this.servers.stop();
  }

  /**
   * How a service reaches this saga log.
   * @returns The `SAGA_LOG_DB_*` variables.
   */
  environment(): ConfigEnv {
    const own = this.servers.environment();
    return {
      SAGA_LOG_DB_USER: own['DB_USER'],
      SAGA_LOG_DB_PASSWORD: own['DB_PASSWORD'],
      SAGA_LOG_DB_CATALOG_NAME: own['DB_CATALOG_NAME'],
      SAGA_LOG_DB_CATALOG_INSTANCE: own['DB_CATALOG_INSTANCE'],
      SAGA_LOG_DB_INSTANCES: own['DB_INSTANCES'],
    };
  }
}
