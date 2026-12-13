import { TenantMoveCheckpointEntity } from '@platform/adapters-postgres';
import { randomBytes } from 'node:crypto';
import { DeployEnvironment, Secret } from '@platform/config';
import {
  DatabaseAuth,
  DatabaseKind,
  DatabaseTokenProvider,
  EntityRegistry,
  PostgresDataSourceFactory,
  TenantWriteFenceEntity,
  type DatabaseSettings,
} from '@platform/persistence';
import { TestDatabaseServer } from '@platform/persistence/test-utils';
import { DataSource } from 'typeorm';
import { LedgerSchema } from './ledger-schema.ts';
import { ServerPasswordTokens } from './server-password-tokens.ts';

/**
 * Pairs of databases, source and target, with the test tables, on the PostgreSQL the Jest run shares, which runs
 * with `wal_level=logical`. The service connects with its own unprivileged role, subject to RLS; logical
 * replication connects as superuser, through the `DataSource` factory the services use, whose password is a callback.
 */
export class TransferTestDatabases {
  private static readonly ROLE = 'ledger_service';
  private static readonly INSTANCE = 'transfer-test';

  private readonly open: DataSource[] = [];
  private readonly created: string[] = [];

  /**
   * @param databases Server the pairs go on: the one the Jest run shares unless the suite isolates its own.
   */
  constructor(private readonly databases = new TestDatabaseServer()) {}

  /** The password provider of the superuser connections, which the logical transfer asks for the subscription password. */
  tokens(): DatabaseTokenProvider {
    return new ServerPasswordTokens(this.databases);
  }

  /** The password the token provider gives for the superuser connection, which a subscription must carry. */
  superuserToken(): Promise<string> {
    const server = this.databases.connection();
    return this.tokens().token({
      host: server.host,
      port: server.port,
      user: server.username,
    });
  }

  /** Creates the service role unless an earlier suite of the run did. */
  async start(): Promise<void> {
    await this.databases.ensureRole(TransferTestDatabases.ROLE);
  }

  /** A new pair of databases, source and target, with the schema created and owned by the service role. */
  async pair(): Promise<{
    readonly source: DataSource;
    readonly target: DataSource;
    readonly sourceAdmin: DataSource;
    readonly targetAdmin: DataSource;
  }> {
    const suffix = randomBytes(4).toString('hex');
    const names = [`source_${suffix}`, `target_${suffix}`];
    await this.databases.recreate(names, TransferTestDatabases.ROLE);
    this.created.push(...names);
    const [source, target] = await Promise.all(
      names.map((name) => this.connect(name, false)),
    );
    if (source === undefined || target === undefined) {
      throw new Error('The databases were not created');
    }
    for (const dataSource of [source, target]) {
      for (const statement of LedgerSchema.STATEMENTS) {
        await dataSource.query(statement);
      }
    }
    return {
      source,
      target,
      sourceAdmin: await this.connect(names[0] ?? '', true),
      targetAdmin: await this.connect(names[1] ?? '', true),
    };
  }

  /** Closes every connection, removes the subscriptions and slots the pairs left and drops the pairs. */
  async stop(): Promise<void> {
    try {
      await Promise.all(
        this.open.splice(0).map((dataSource) => dataSource.destroy()),
      );
    } finally {
      const created = this.created.splice(0);
      for (const name of created) {
        await this.releaseReplication(name);
      }
      await this.databases.drop(created);
    }
  }

  private async releaseReplication(database: string): Promise<void> {
    const admin = await this.connect(database, true);
    try {
      const subscriptions: { subname: string }[] = await admin.query(
        'SELECT subname FROM pg_subscription WHERE subdbid = (SELECT oid FROM pg_database WHERE datname = current_database())',
      );
      for (const { subname } of subscriptions) {
        await admin.query(`ALTER SUBSCRIPTION "${subname}" DISABLE`);
        await admin.query(
          `ALTER SUBSCRIPTION "${subname}" SET (slot_name = NONE)`,
        );
        await admin.query(`DROP SUBSCRIPTION "${subname}"`);
      }
      await admin.query(
        'SELECT pg_drop_replication_slot(slot_name) FROM pg_replication_slots WHERE database = current_database() AND NOT active',
      );
    } finally {
      this.open.splice(this.open.indexOf(admin), 1);
      await admin.destroy();
    }
  }

  private async connect(database: string, admin: boolean): Promise<DataSource> {
    const dataSource = admin
      ? this.adminSource(database)
      : this.serviceSource(database);
    await dataSource.initialize();
    this.open.push(dataSource);
    return dataSource;
  }

  private serviceSource(database: string): DataSource {
    const server = this.databases.connection();
    return new DataSource({
      type: 'postgres',
      host: server.host,
      port: server.port,
      username: TransferTestDatabases.ROLE,
      password: this.databases.rolePassword(),
      database,
      poolSize: 12,
      entities: [TenantMoveCheckpointEntity, TenantWriteFenceEntity],
    });
  }

  private adminSource(database: string): DataSource {
    const server = this.databases.connection();
    const settings: DatabaseSettings = {
      DEPLOY_ENVIRONMENT: DeployEnvironment.Local,
      DB_AUTH: DatabaseAuth.Password,
      DB_USER: server.username,
      DB_PASSWORD: new Secret(server.password),
      DB_SSL: false,
      DB_POOL_MAX: 12,
      DB_STATEMENT_TIMEOUT_MS: 30_000,
      DB_CONNECT_TIMEOUT_MS: 5_000,
      DB_CATALOG_NAME: database,
      DB_CATALOG_INSTANCE: TransferTestDatabases.INSTANCE,
      DB_INSTANCES: {},
    };
    const empty = { entities: [], migrations: [] };
    return new PostgresDataSourceFactory(
      settings,
      {
        entities: [TenantMoveCheckpointEntity, TenantWriteFenceEntity],
        migrations: [],
      },
      empty,
      new EntityRegistry(),
      this.tokens(),
    ).create(
      {
        kind: DatabaseKind.Shard,
        instance: TransferTestDatabases.INSTANCE,
        database,
      },
      { primary: { host: server.host, port: server.port }, replicas: [] },
    );
  }
}
