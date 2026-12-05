import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { ShardKey } from '@platform/sharding';
import { LocalUsageFacade } from './application/local-usage.facade.js';
import { RecordUsageUseCase } from './application/use-cases/record-usage.use-case.js';
import { TrackMembershipUseCase } from './application/use-cases/track-membership.use-case.js';
import { UsageFacade } from './application/usage.facade.js';
import { MemberRoster } from './domain/ports/member-roster.js';
import { UsageLedger } from './domain/ports/usage-ledger.js';
import { BillingMemberEntity } from './adapters/persistence/entities/billing-member.entity.js';
import { UsageRecordEntity } from './adapters/persistence/entities/usage-record.entity.js';
import { UsageTotalEntity } from './adapters/persistence/entities/usage-total.entity.js';
import { TypeOrmMemberRoster } from './adapters/persistence/typeorm-member-roster.js';
import { TypeOrmUsageLedger } from './adapters/persistence/typeorm-usage-ledger.js';
import { UsageConsumer } from './handlers/events/usage.consumer.js';
import { usageShardMigrations } from './adapters/persistence/migrations/index.js';
import { UsageTenantMoveManifest } from './adapters/persistence/usage-tenant-move.manifest.js';

/** Metered usage of each tenant and its member count. */
@Module({
  imports: [
    PersistenceModule.forFeature({
      entities: [UsageRecordEntity, UsageTotalEntity, BillingMemberEntity],
      sharding: { key: ShardKey.Tenant },
    }),
  ],
  providers: [
    { provide: UsageLedger, useClass: TypeOrmUsageLedger },
    { provide: MemberRoster, useClass: TypeOrmMemberRoster },
    RecordUsageUseCase,
    TrackMembershipUseCase,
    { provide: UsageFacade, useClass: LocalUsageFacade },
    UsageConsumer,
  ],
  exports: [UsageFacade],
})
export class UsageModule {
  /** Shard migrations of the module, in timestamp order. */
  static readonly shardMigrations = usageShardMigrations;

  /** The shard tables that travel with a tenant when it moves to another shard. */
  static readonly tenantMoveManifest = new UsageTenantMoveManifest();
}
