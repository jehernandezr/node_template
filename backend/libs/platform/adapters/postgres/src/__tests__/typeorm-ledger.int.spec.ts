import {
  ContainerRuntime,
  FixedClock,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { LedgerChart, runLedgerContract } from '@platform/ledger/test-utils';
import {
  PersistenceFeature,
  PlatformPersistenceMigrations,
} from '@platform/persistence';
import { ShardedTestDatabase } from '@platform/persistence/test-utils';
import { LedgerTables } from '../ledger-tables.ts';
import { TypeOrmLedger } from '../stores/typeorm-ledger.ts';

jest.setTimeout(180_000);

const runtime = new ContainerRuntime(process.env);

runtime.describeIfAvailable('TypeOrmLedger over PostgreSQL', () => {
  const ids = new SequentialIdGenerator();
  const db = new ShardedTestDatabase({
    shard: {
      entities: LedgerTables.entities,
      migrations: [
        ...PlatformPersistenceMigrations.shard,
        ...LedgerTables.shardMigrations,
      ],
    },
    catalog: { entities: [], migrations: [] },
  });
  let ledger: TypeOrmLedger;

  beforeAll(async () => {
    await db.start();
    await db.migrate();
    ledger = new TypeOrmLedger(
      db.kitFor(new PersistenceFeature({ entities: LedgerTables.entities })),
      ids,
    );
  });

  afterAll(async () => {
    await db.stop();
  });

  const emptyBook = async (tenantId: string): Promise<TypeOrmLedger> => {
    await db.inTenant(tenantId, () =>
      db.transactions.runInTransaction(async () => {
        const manager = await db.managerFor(tenantId);
        for (const table of [...LedgerTables.tables].reverse()) {
          await manager.query(`DELETE FROM "${table}"`);
        }
      }),
    );
    return ledger.forTenant(tenantId);
  };

  runLedgerContract('TypeOrmLedger', () =>
    emptyBook(ShardedTestDatabase.TENANT_A),
  );

  it('keeps the book of each tenant apart', async () => {
    const first = await emptyBook(ShardedTestDatabase.TENANT_A);
    const second = await emptyBook(ShardedTestDatabase.TENANT_B);
    await LedgerChart.open(first);
    await LedgerChart.open(second);

    await first.post(
      LedgerChart.sale(ids.next().toString(), '2026-03-10', 50_000),
      new FixedClock().now(),
    );

    await expect(
      second.balance(LedgerChart.INCOME.code, '2026-12-31'),
    ).resolves.toMatchObject({ balanceMinor: 0 });
    await expect(
      first.balance(LedgerChart.INCOME.code, '2026-12-31'),
    ).resolves.toMatchObject({ balanceMinor: 50_000 });
  });

  it('adds concurrent posts on one account without losing an amount', async () => {
    const book = await emptyBook(ShardedTestDatabase.TENANT_A);
    await LedgerChart.open(book);
    const at = new FixedClock().now();

    await Promise.all(
      Array.from({ length: 8 }, () =>
        book.post(
          LedgerChart.sale(ids.next().toString(), '2026-03-10', 1_000),
          at,
        ),
      ),
    );

    await expect(
      book.balance(LedgerChart.RECEIVABLE.code, '2026-03-10'),
    ).resolves.toMatchObject({ debitMinor: 8_000, balanceMinor: 8_000 });
  });
});
