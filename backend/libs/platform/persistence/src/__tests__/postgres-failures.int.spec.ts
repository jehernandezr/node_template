import { Secret } from '@platform/config';
import { FailureKind } from '@platform/kernel';
import {
  ContainerRuntime,
  Eventually,
  ToxiproxyServer,
  type ToxiproxyEndpoint,
} from '@platform/kernel/test-utils';
import type { DataSource } from 'typeorm';
import { databaseConfigSchema } from '../config/database.config.ts';
import { EntityRegistry } from '../entity-registry.ts';
import { PostgresFailureClassifier } from '../errors/postgres-failure-classifier.ts';
import { DatabaseKind } from '../model/database-kind.enum.ts';
import { PasswordDatabaseTokenProvider } from '../password-database-token-provider.ts';
import { PostgresDataSourceFactory } from '../postgres-data-source-factory.ts';
import { TestDatabaseServer } from './utils/servers/test-database-server.ts';

jest.setTimeout(120_000);

const DATABASE = 'failures_probe_shard_0';
const PROXY = 'postgres';
const CONNECT_TIMEOUT_MS = 1_000;
const SLOWER_THAN_CONNECT_MS = CONNECT_TIMEOUT_MS * 3;
const RECOVERY_MS = 30_000;

const runtime = new ContainerRuntime(process.env);

runtime.describeIfAvailable('PostgreSQL through a faulty link', () => {
  const server = new TestDatabaseServer();
  const toxiproxy = new ToxiproxyServer();
  const opened: DataSource[] = [];
  let endpoint: ToxiproxyEndpoint;

  const open = (): DataSource => {
    const { username, password } = server.connection();
    const dataSource = new PostgresDataSourceFactory(
      databaseConfigSchema.parse({
        DB_USER: username,
        DB_PASSWORD: password,
        DB_CATALOG_NAME: 'failures_probe_catalog',
        DB_POOL_MAX: '2',
        DB_CONNECT_TIMEOUT_MS: String(CONNECT_TIMEOUT_MS),
      }),
      { entities: [], migrations: [] },
      { entities: [], migrations: [] },
      new EntityRegistry(),
      new PasswordDatabaseTokenProvider(new Secret(password)),
    ).create(
      { kind: DatabaseKind.Shard, instance: 'proxied', database: DATABASE },
      { primary: endpoint, replicas: [] },
    );
    opened.push(dataSource);
    return dataSource;
  };

  const databaseOf = async (dataSource: DataSource): Promise<string> => {
    const rows: { name: string }[] = await dataSource.query(
      'SELECT current_database() AS name',
    );
    return rows[0]?.name ?? '';
  };

  beforeAll(async () => {
    await server.recreate([DATABASE]);
    await toxiproxy.start();
    const { host, port } = server.connection();
    endpoint = await toxiproxy.proxy(PROXY, { host, port });
  }, 300_000);

  afterEach(() => toxiproxy.restore());

  afterAll(async () => {
    await Promise.all(
      opened
        .filter((dataSource) => dataSource.isInitialized)
        .map((dataSource) => dataSource.destroy()),
    );
    await toxiproxy.stop();
    await server.drop([DATABASE]);
  });

  it('gives up opening a connection when the server answers slower than DB_CONNECT_TIMEOUT_MS', async () => {
    await toxiproxy.slow(PROXY, SLOWER_THAN_CONNECT_MS);
    const startedAt = performance.now();

    await expect(open().initialize()).rejects.toThrow();

    expect(performance.now() - startedAt).toBeLessThan(SLOWER_THAN_CONNECT_MS);
  });

  it('fails the queries of an outage as transient and serves again once the link is back', async () => {
    const dataSource = await open().initialize();
    await expect(databaseOf(dataSource)).resolves.toBe(DATABASE);

    await toxiproxy.cut(PROXY);
    const failure: unknown = await databaseOf(dataSource).catch(
      (error: unknown) => error,
    );
    await toxiproxy.restore();

    expect(PostgresFailureClassifier.classify(failure)).toBe(
      FailureKind.Transient,
    );
    await Eventually.until(
      async () => (await databaseOf(dataSource).catch(() => '')) === DATABASE,
      RECOVERY_MS,
    );
  });
});
