import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { LocalUsageFacade } from './application/local-usage.facade.ts';
import { RecordUsageUseCase } from './application/record-usage.use-case.ts';
import { TrackMembershipUseCase } from './application/track-membership.use-case.ts';
import { UsageFacade } from './application/usage.facade.ts';
import { MemberRoster } from './ports/member-roster.ts';
import { UsageLedger } from './ports/usage-ledger.ts';
import { BillingMemberEntity } from './adapters/entities/billing-member.entity.ts';
import { UsageRecordEntity } from './adapters/entities/usage-record.entity.ts';
import { UsageTotalEntity } from './adapters/entities/usage-total.entity.ts';
import { TypeOrmMemberRoster } from './adapters/typeorm-member-roster.ts';
import { TypeOrmUsageLedger } from './adapters/typeorm-usage-ledger.ts';
import { UsageConsumer } from './handlers/usage.consumer.ts';
import { usageShardMigrations } from './adapters/migrations/index.ts';
import { UsageTenantMoveManifest } from './adapters/usage-tenant-move.manifest.ts';

/** Metered usage of each tenant and its member count. */
@Module({
  imports: [
    PersistenceModule.forFeature({
      entities: [UsageRecordEntity, UsageTotalEntity, BillingMemberEntity],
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
