/**
 * @isolated-server A shard move creates publications, subscriptions and replication slots on its server.
 */
import { randomBytes } from 'node:crypto';
import { Secret } from '@platform/config';
import { ContainerRuntime, FixedClock } from '@platform/kernel/test-utils';
import {
  PasswordDatabaseTokenProvider,
  type ShardLocation,
} from '@platform/persistence';
import {
  IsolatedPostgresServer,
  TestDatabaseServer,
} from '@platform/persistence/test-utils';
import { DirectoryStore, type TenantPlacement } from '@platform/sharding';
import { DataSource } from 'typeorm';
import { InMemoryShardRegistry } from '../../../__tests__/utils/doubles/in-memory-shard-registry.ts';
import { ServiceErrorCode } from '../../../errors/service-error-code.enum.ts';
import { ShardMoveSides } from '../shard-move-sides.ts';
import { ShardMover } from '../shard-mover.ts';

const SOURCE = 'instance-a';
const TARGET = 'instance-b';

const SCHEMA = [
  'CREATE TABLE migrations (id serial PRIMARY KEY, name text NOT NULL)',
  'CREATE TABLE ledgers (id bigserial PRIMARY KEY, name text NOT NULL)',
  'CREATE TABLE entries (id uuid PRIMARY KEY, ledger_id bigint NOT NULL REFERENCES ledgers (id), amount int NOT NULL)',
  'CREATE TABLE events (id bigint NOT NULL, day date NOT NULL, PRIMARY KEY (id, day)) PARTITION BY RANGE (day)',
] as const;

/** The instance of each shard, read from the registry the move switches. */
class RegistryDirectory extends DirectoryStore {
  constructor(private readonly registry: InMemoryShardRegistry) {
    super();
  }

  override async getPlacement(): Promise<TenantPlacement | null> {
    return null;
  }

  override async getInstance(logicalShard: string): Promise<string | null> {
    return this.registry.instances.get(logicalShard) ?? null;
  }
}

/** A registry whose shard another writer moved during the copy: the switch finds it changed. */
class DriftedRegistry extends InMemoryShardRegistry {
  override async relocate(): Promise<boolean> {
    return false;
  }
}

/** Source and target as two databases of one server; the target gets the shard schema when first asked for. */
class PairSides extends ShardMoveSides {
  private migrated = false;

  constructor(
    private readonly sourceSide: DataSource,
    private readonly targetSide: DataSource,
  ) {
    super();
  }

  override async source(): Promise<DataSource> {
    return this.sourceSide;
  }

  override async target(location: ShardLocation): Promise<DataSource> {
    expect(location.instance).toBe(TARGET);
    if (!this.migrated) {
      for (const statement of SCHEMA) {
        await this.targetSide.query(statement);
      }
      this.migrated = true;
    }
    return this.targetSide;
  }
}

new ContainerRuntime(process.env).describeIfAvailable(
  'ShardMover over PostgreSQL',
  () => {
    jest.setTimeout(180_000);
    const server = new IsolatedPostgresServer();
    const databases = new TestDatabaseServer(server);
    const open: DataSource[] = [];
    const created: string[] = [];

    const connect = async (database: string): Promise<DataSource> => {
      const postgres = databases.connection();
      const dataSource = new DataSource({
        type: 'postgres',
        host: postgres.host,
        port: postgres.port,
        username: postgres.username,
        password: postgres.password,
        database,
      });
      await dataSource.initialize();
      open.push(dataSource);
      return dataSource;
    };

    const pair = async (
      schema: readonly string[] = SCHEMA,
    ): Promise<{ source: DataSource; target: DataSource; shard: string }> => {
      const shard = `shard_${randomBytes(4).toString('hex')}`;
      const names = [shard, `${shard}_copy`];
      await databases.recreate(names);
      created.push(...names);
      const source = await connect(names[0] ?? '');
      const target = await connect(names[1] ?? '');
      for (const statement of schema) {
        await source.query(statement);
      }
      await source.query(
        "CREATE TABLE events_2026 PARTITION OF events FOR VALUES FROM ('2026-01-01') TO ('2027-01-01')",
      );
      return { source, target, shard };
    };

    const mover = (
      registry: InMemoryShardRegistry,
      source: DataSource,
      target: DataSource,
    ): ShardMover =>
      new ShardMover(
        new RegistryDirectory(registry),
        registry,
        new PairSides(source, target),
        new PasswordDatabaseTokenProvider(
          new Secret(databases.connection().password),
        ),
        new FixedClock(),
        {
          caughtUpBytes: 0,
          copyTimeoutMs: 60_000,
          freezeTimeoutMs: 30_000,
          sourceHost: 'localhost',
          sourcePort: 5432,
        },
      );

    const seed = async (source: DataSource, ledgers: number): Promise<void> => {
      for (let i = 0; i < ledgers; i += 1) {
        const [{ id }] = (await source.query(
          'INSERT INTO ledgers (name) VALUES ($1) RETURNING id',
          [`ledger ${i}`],
        )) as { id: string }[];
        await source.query(
          'INSERT INTO entries (id, ledger_id, amount) VALUES (gen_random_uuid(), $1, $2)',
          [id, i],
        );
      }
      await source.query(
        "INSERT INTO events (id, day) VALUES (1, '2026-03-01'), (2, '2026-04-01')",
      );
    };

    const replicationLeft = async (
      source: DataSource,
      target: DataSource,
    ): Promise<number> => {
      const [published] = (await source.query(
        "SELECT (SELECT count(*) FROM pg_publication WHERE pubname LIKE 'shard_move_%')::int + (SELECT count(*) FROM pg_replication_slots WHERE slot_name LIKE 'shard_move_%' AND database = current_database())::int AS n",
      )) as { n: number }[];
      const [subscribed] = (await target.query(
        "SELECT count(*)::int AS n FROM pg_subscription WHERE subname LIKE 'shard_move_%' AND subdbid = (SELECT oid FROM pg_database WHERE datname = current_database())",
      )) as { n: number }[];
      return (published?.n ?? 0) + (subscribed?.n ?? 0);
    };

    const writesOn = async (database: string): Promise<boolean> => {
      const fresh = await connect(database);
      return fresh
        .query("INSERT INTO ledgers (name) VALUES ('late')")
        .then(() => true)
        .catch((error: { code?: string }) => {
          expect(error.code).toBe('25006');
          return false;
        });
    };

    beforeAll(async () => {
      await server.start();
    });

    afterAll(async () => {
      try {
        await Promise.all(open.splice(0).map((source) => source.destroy()));
      } finally {
        await databases.drop(created);
        await server.stop();
      }
    });

    it('copies every table, carries the sequences, freezes the source and switches the directory', async () => {
      const { source, target, shard } = await pair();
      await seed(source, 25);
      const registry = new InMemoryShardRegistry({ [shard]: SOURCE });

      const report = await mover(registry, source, target).move({
        logicalShard: shard,
        target: TARGET,
      });

      expect(report).toEqual({
        logicalShard: shard,
        from: SOURCE,
        to: TARGET,
        moved: true,
        tables: [
          { table: 'entries', rows: 25 },
          { table: 'events', rows: 2 },
          { table: 'ledgers', rows: 25 },
        ],
      });
      expect(registry.instances.get(shard)).toBe(TARGET);
      const [next] = (await target.query(
        "INSERT INTO ledgers (name) VALUES ('after') RETURNING id",
      )) as { id: string }[];
      expect(Number(next?.id)).toBe(26);
      await expect(writesOn(shard)).resolves.toBe(false);
      await expect(replicationLeft(source, target)).resolves.toBe(0);
    });

    it('changes nothing when the shard already lives on the target', async () => {
      const { source, target, shard } = await pair();
      const registry = new InMemoryShardRegistry({ [shard]: TARGET });

      await expect(
        mover(registry, source, target).move({
          logicalShard: shard,
          target: TARGET,
        }),
      ).resolves.toMatchObject({ moved: false, tables: [] });
      await expect(writesOn(shard)).resolves.toBe(true);
    });

    it('refuses a shard with a table without primary key and leaves it writable', async () => {
      const { source, target, shard } = await pair([
        ...SCHEMA,
        'CREATE TABLE notes (body text)',
      ]);
      const registry = new InMemoryShardRegistry({ [shard]: SOURCE });

      await expect(
        mover(registry, source, target).move({
          logicalShard: shard,
          target: TARGET,
        }),
      ).rejects.toMatchObject({
        code: ServiceErrorCode.ShardMoveNotMovable,
        details: { tables: 'notes' },
      });
      await expect(writesOn(shard)).resolves.toBe(true);
    });

    it('opens the source again and drops the copy when the directory changed during the copy', async () => {
      const { source, target, shard } = await pair();
      await seed(source, 3);
      const registry = new DriftedRegistry({ [shard]: SOURCE });

      await expect(
        mover(registry, source, target).move({
          logicalShard: shard,
          target: TARGET,
        }),
      ).rejects.toMatchObject({ code: ServiceErrorCode.ShardMoveNotMovable });
      expect(registry.instances.get(shard)).toBe(SOURCE);
      await expect(writesOn(shard)).resolves.toBe(true);
      await expect(replicationLeft(source, target)).resolves.toBe(0);
    });

    it('stops a move on request and opens the source again', async () => {
      const { source, target, shard } = await pair();
      const registry = new InMemoryShardRegistry({ [shard]: SOURCE });
      await source.query(
        `ALTER DATABASE ${shard} SET default_transaction_read_only = on`,
      );

      await expect(
        mover(registry, source, target).abort({
          logicalShard: shard,
          target: TARGET,
        }),
      ).resolves.toMatchObject({ from: SOURCE, moved: false });
      await expect(writesOn(shard)).resolves.toBe(true);
    });
  },
);
