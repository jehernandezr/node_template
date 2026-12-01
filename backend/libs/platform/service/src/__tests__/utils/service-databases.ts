import type { ConfigEnv } from '@platform/config';
import type { PostgresConnection } from './postgres-connection.js';
import { ProbeDatabase } from './probe-database.js';

/**
 * A freshly created catalog and two shards on the test server. Each test requests its own, so
 * none depends on the state another one leaves behind.
 */
export class ServiceDatabases {
  static readonly INSTANCE = 'main';

  readonly catalog: ProbeDatabase;
  readonly shards: readonly [ProbeDatabase, ProbeDatabase];

  constructor(
    private readonly connection: PostgresConnection,
    names: {
      readonly catalog: string;
      readonly shards: readonly [string, string];
    },
  ) {
    this.catalog = new ProbeDatabase(connection, names.catalog);
    this.shards = [
      new ProbeDatabase(connection, names.shards[0]),
      new ProbeDatabase(connection, names.shards[1]),
    ];
  }

  /**
   * Names of the catalog and both shards.
   * @returns The catalog first, then the shards in order.
   */
  names(): readonly string[] {
    return [
      this.catalog.database,
      ...this.shards.map((shard) => shard.database),
    ];
  }

  /** Environment variables that point the service at these databases. */
  environment(serviceName: string): ConfigEnv {
    return {
      SERVICE_NAME: serviceName,
      DB_USER: this.connection.username,
      DB_PASSWORD: this.connection.password,
      DB_CATALOG_NAME: this.catalog.database,
      DB_CATALOG_INSTANCE: ServiceDatabases.INSTANCE,
      DB_INSTANCES: JSON.stringify({
        [ServiceDatabases.INSTANCE]: {
          primary: { host: this.connection.host, port: this.connection.port },
        },
      }),
      OTEL_SDK_DISABLED: 'true',
    };
  }

  /**
   * The shard declaration the migrate task receives: both shards on the instance of `environment`.
   * @returns `MIGRATE_SHARD_INSTANCES`.
   */
  declaration(): ConfigEnv {
    return {
      MIGRATE_SHARD_INSTANCES: JSON.stringify(
        Object.fromEntries(
          this.shards.map((shard) => [
            shard.database,
            ServiceDatabases.INSTANCE,
          ]),
        ),
      ),
    };
  }

  /** Records the two shards in the catalog directory, which must already be migrated. */
  async registerShards(): Promise<void> {
    const [first, second] = this.shards;
    await this.catalog.query(
      `INSERT INTO shard_instances (logical_shard, instance, updated_at) VALUES ('${first.database}', '${ServiceDatabases.INSTANCE}', now()), ('${second.database}', '${ServiceDatabases.INSTANCE}', now())`,
    );
  }
}
