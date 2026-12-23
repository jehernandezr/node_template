import { LlmStopReason, type AiInteraction } from '@platform/ai';
import { DurationMs } from '@platform/kernel';
import {
  ContainerRuntime,
  FixedClock,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import {
  AcrossShards,
  PersistenceFeature,
  PlatformPersistenceMigrations,
  TenantMaintenanceSession,
  TenantWriteFence,
} from '@platform/persistence';
import { ShardedTestDatabase } from '@platform/persistence/test-utils';
import { AiInteractionTables } from '../ai-interaction-tables.ts';
import { AiInteractionEntity } from '../entities/ai-interaction.entity.ts';
import { CreateTenantWriteFences1794800001002 } from '../migrations/shard/1794800001002-CreateTenantWriteFences.ts';
import { TypeOrmAiInteractionLog } from '../stores/typeorm-ai-interaction-log.ts';

jest.setTimeout(180_000);

const interactionOf = (
  tenantId: string,
  userId: string | null,
): AiInteraction => ({
  tenantId,
  userId,
  purpose: 'support.summarize_ticket@2',
  model: 'claude-model',
  input: 'Write to [EMAIL_1]',
  output: 'Done',
  toolCalls: ['find_order'],
  stopReason: LlmStopReason.ToolUse,
  usage: {
    inputTokens: 10,
    outputTokens: 5,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
  },
});

const keyOf = (row: AiInteractionEntity): string =>
  `${row.tenantId}:${row.userId ?? '-'}`;

const runtime = new ContainerRuntime(process.env);

runtime.describeIfAvailable('TypeOrmAiInteractionLog over PostgreSQL', () => {
  const db = new ShardedTestDatabase({
    shard: {
      entities: AiInteractionTables.entities,
      migrations: [
        ...PlatformPersistenceMigrations.shard,
        CreateTenantWriteFences1794800001002,
        ...AiInteractionTables.shardMigrations,
      ],
    },
    catalog: { entities: [], migrations: [] },
  });
  const clock = new FixedClock();
  let maintenance: TenantMaintenanceSession;
  let log: TypeOrmAiInteractionLog;

  const kept = async (): Promise<AiInteractionEntity[]> => {
    const outcome = await maintenance.everyShard((manager) =>
      manager.find(AiInteractionEntity),
    );
    expect(outcome.failures).toEqual([]);
    return AcrossShards.rows(outcome);
  };

  beforeAll(async () => {
    await db.start();
    await db.migrate();
    maintenance = new TenantMaintenanceSession(
      new TenantWriteFence(),
      db.acrossShards,
    );
    log = new TypeOrmAiInteractionLog(
      db.kitFor(
        new PersistenceFeature({ entities: AiInteractionTables.entities }),
      ),
      new SequentialIdGenerator(),
      clock,
      maintenance,
    );
  });

  afterAll(async () => {
    await db.stop();
  });

  it('keeps each call under its tenant and deletes by age and by user across shards', async () => {
    await log.record(interactionOf(ShardedTestDatabase.TENANT_A, 'user-1'));
    clock.advance(DurationMs.Day);
    await log.record(interactionOf(ShardedTestDatabase.TENANT_B, 'user-2'));
    await log.record(interactionOf(ShardedTestDatabase.TENANT_B, 'user-1'));
    await log.record(interactionOf(ShardedTestDatabase.TENANT_A, null));

    const rows = await kept();
    expect(rows.map(keyOf).sort()).toEqual(
      [
        `${ShardedTestDatabase.TENANT_A}:user-1`,
        `${ShardedTestDatabase.TENANT_A}:-`,
        `${ShardedTestDatabase.TENANT_B}:user-1`,
        `${ShardedTestDatabase.TENANT_B}:user-2`,
      ].sort(),
    );
    expect(rows.map((row) => [row.toolCalls, row.inputTokens])).toEqual(
      rows.map(() => [['find_order'], 10]),
    );

    await expect(log.purgeCompleted(clock.now())).resolves.toBe(1);
    await expect(log.forgetUser('user-1')).resolves.toBe(1);
    await expect(log.forgetUser('user-1')).resolves.toBe(0);
    expect((await kept()).map(keyOf).sort()).toEqual(
      [
        `${ShardedTestDatabase.TENANT_A}:-`,
        `${ShardedTestDatabase.TENANT_B}:user-2`,
      ].sort(),
    );
  });
});
