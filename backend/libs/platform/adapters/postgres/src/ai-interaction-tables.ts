import type { EntityClass, MigrationClass } from '@platform/persistence';
import { AiInteractionEntity } from './entities/ai-interaction.entity.ts';
import { CreateAiInteractions1794800001601 } from './migrations/ai/1794800001601-CreateAiInteractions.ts';

/**
 * The shard tables of `TypeOrmAiInteractionLog`, for a service that keeps its model calls: it registers the entities
 * in its feature, runs the migrations after the platform shard migrations, whose `tenant_write_fences` its purges read, and moves the
 * tables with its tenants.
 */
export class AiInteractionTables {
  /** Entities of the model calls. */
  static readonly entities: readonly EntityClass[] = [AiInteractionEntity];

  /** Shard migrations of the model calls, in timestamp order. */
  static readonly shardMigrations: readonly MigrationClass[] = [
    CreateAiInteractions1794800001601,
  ];

  /** Tables of the model calls with a `tenant_id` column. */
  static readonly tables: readonly string[] = ['ai_interactions'];
}
