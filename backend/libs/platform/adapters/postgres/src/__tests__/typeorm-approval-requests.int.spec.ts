import {
  runApprovalRequestsContract,
  ApprovalRequestSamples,
} from '@platform/approvals/test-utils';
import {
  ContainerRuntime,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import {
  PersistenceFeature,
  PlatformPersistenceMigrations,
} from '@platform/persistence';
import { ShardedTestDatabase } from '@platform/persistence/test-utils';
import { ApprovalTables } from '../approval-tables.ts';
import { TypeOrmApprovalRequests } from '../stores/typeorm-approval-requests.ts';

jest.setTimeout(180_000);

const runtime = new ContainerRuntime(process.env);

runtime.describeIfAvailable('TypeOrmApprovalRequests over PostgreSQL', () => {
  const ids = new SequentialIdGenerator();
  const db = new ShardedTestDatabase({
    shard: {
      entities: ApprovalTables.entities,
      migrations: [
        ...PlatformPersistenceMigrations.shard,
        ...ApprovalTables.shardMigrations,
      ],
    },
    catalog: { entities: [], migrations: [] },
  });
  let requests: TypeOrmApprovalRequests;

  beforeAll(async () => {
    await db.start();
    await db.migrate();
    requests = new TypeOrmApprovalRequests(
      db.kitFor(new PersistenceFeature({ entities: ApprovalTables.entities })),
    );
  });

  afterAll(async () => {
    await db.stop();
  });

  const empty = async (tenantId: string): Promise<TypeOrmApprovalRequests> => {
    await db.inTenant(tenantId, () =>
      db.transactions.runInTransaction(async () => {
        const manager = await db.managerFor(tenantId);
        await manager.query('DELETE FROM "approval_requests"');
      }),
    );
    return requests.forTenant(tenantId);
  };

  runApprovalRequestsContract('TypeOrmApprovalRequests', async () => ({
    requests: await empty(ShardedTestDatabase.TENANT_A),
    nextId: () => ids.next().toString(),
  }));

  it('keeps the requests of each tenant apart', async () => {
    const first = await empty(ShardedTestDatabase.TENANT_A);
    const second = await empty(ShardedTestDatabase.TENANT_B);
    const request = ApprovalRequestSamples.pending(ids.next().toString());

    await first.insert(request);

    expect(await second.find(request.snapshot().id)).toBeNull();
    expect(await first.find(request.snapshot().id)).not.toBeNull();
  });
});
