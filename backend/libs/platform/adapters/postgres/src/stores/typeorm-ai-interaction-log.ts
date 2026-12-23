import type { AiInteraction, AiInteractionLog } from '@platform/ai';
import type { Clock, IdGenerator } from '@platform/kernel';
import {
  TenantIsolatedRepository,
  TenantMaintenanceSession,
  TenantWriteFence,
  type RepositoryKit,
} from '@platform/persistence';
import { LessThan, type EntityManager, type FindOptionsWhere } from 'typeorm';
import { AiInteractionEntity } from '../entities/ai-interaction.entity.ts';

/**
 * `AiInteractionLog` over `ai_interactions` of the tenant's shard. A call is written under the tenant it ran for. The
 * retention and the erasure of a user run in a maintenance session on every shard and leave out the tenants halfway
 * through a move; the retention tolerates a down shard, which the next run covers, while the erasure needs them all.
 */
export class TypeOrmAiInteractionLog
  extends TenantIsolatedRepository
  implements AiInteractionLog
{
  /**
   * @param kit Repository kit of the feature that registers the interaction entities.
   * @param ids Generator of the row ids.
   * @param clock Time of each call.
   * @param maintenance Session that deletes across the tenants of every shard.
   */
  constructor(
    kit: RepositoryKit,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
    private readonly maintenance: TenantMaintenanceSession,
  ) {
    super(kit);
  }

  async record(interaction: AiInteraction): Promise<void> {
    const row = new AiInteractionEntity();
    row.id = this.ids.next().toString();
    row.version = 1;
    row.createdAt = this.clock.now();
    row.userId = interaction.userId;
    row.purpose = interaction.purpose;
    row.model = interaction.model;
    row.input = interaction.input;
    row.output = interaction.output;
    row.toolCalls = [...interaction.toolCalls];
    row.stopReason = interaction.stopReason;
    row.inputTokens = interaction.usage.inputTokens;
    row.outputTokens = interaction.usage.outputTokens;
    row.cacheReadTokens = interaction.usage.cacheReadTokens;
    row.cacheWriteTokens = interaction.usage.cacheWriteTokens;
    await this.forTenant(interaction.tenantId).insertOwned(
      AiInteractionEntity,
      row,
    );
  }

  async purgeCompleted(before: Date): Promise<number> {
    const outcome = await this.maintenance.everyShard((manager) =>
      TypeOrmAiInteractionLog.deleted(manager, { createdAt: LessThan(before) }),
    );
    return outcome.results.reduce((sum, result) => sum + result.value, 0);
  }

  async forgetUser(userId: string): Promise<number> {
    const outcome = await this.maintenance.everyShard((manager) =>
      TypeOrmAiInteractionLog.deleted(manager, { userId }),
    );
    TenantMaintenanceSession.requireAllShards(outcome);
    return outcome.results.reduce((sum, result) => sum + result.value, 0);
  }

  private static async deleted(
    manager: EntityManager,
    criteria: FindOptionsWhere<AiInteractionEntity>,
  ): Promise<number> {
    const result = await manager.delete(AiInteractionEntity, {
      ...criteria,
      tenantId: TenantWriteFence.unfencedTenant(),
    });
    return result.affected ?? 0;
  }
}
