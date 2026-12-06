import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { AdvanceDunningJob } from './handlers/advance-dunning.job.ts';
import { AdvanceDunningUseCase } from './application/advance-dunning.use-case.ts';
import { ChangePlanUseCase } from './application/change-plan.use-case.ts';
import { CloseSubscriptionPeriodUseCase } from './application/close-subscription-period.use-case.ts';
import { LocalSubscriptionsFacade } from './application/local-subscriptions.facade.ts';
import { OpenSubscriptionUseCase } from './application/open-subscription.use-case.ts';
import { SubscriptionEvents } from './application/subscription-events.ts';
import { SubscriptionStanding } from './application/subscription-standing.ts';
import { SubscriptionsFacade } from './application/subscriptions.facade.ts';
import { SubscriptionMaintenance } from './ports/subscription-maintenance.ts';
import { SubscriptionRepository } from './ports/subscription.repository.ts';
import { SubscriptionEntity } from './adapters/entities/subscription.entity.ts';
import { TypeOrmSubscriptionMaintenance } from './adapters/typeorm-subscription-maintenance.ts';
import { TypeOrmSubscriptionRepository } from './adapters/typeorm-subscription.repository.ts';
import { SubscriptionsController } from './handlers/subscriptions.controller.ts';
import { BillingSettings } from '../../billing.settings.ts';
import { PlansModule } from '../plans/plans.module.ts';
import { UsageModule } from '../usage/usage.module.ts';
import { subscriptionShardMigrations } from './adapters/migrations/index.ts';
import { SubscriptionsTenantMoveManifest } from './adapters/subscriptions-tenant-move.manifest.ts';

/** Each tenant's subscription: plan, periods, proration and delinquency. */
@Module({
  imports: [
    PlansModule,
    UsageModule,
    PersistenceModule.forFeature({
      entities: [SubscriptionEntity],
    }),
  ],
  controllers: [SubscriptionsController],
  providers: [
    BillingSettings,
    {
      provide: SubscriptionRepository,
      useClass: TypeOrmSubscriptionRepository,
    },
    {
      provide: SubscriptionMaintenance,
      useClass: TypeOrmSubscriptionMaintenance,
    },
    SubscriptionEvents,
    OpenSubscriptionUseCase,
    ChangePlanUseCase,
    CloseSubscriptionPeriodUseCase,
    SubscriptionStanding,
    AdvanceDunningUseCase,
    AdvanceDunningJob,
    { provide: SubscriptionsFacade, useClass: LocalSubscriptionsFacade },
  ],
  exports: [SubscriptionsFacade],
})
export class SubscriptionsModule {
  /** Shard migrations of the module, in timestamp order. */
  static readonly shardMigrations = subscriptionShardMigrations;

  /** The shard tables that travel with a tenant when it moves to another shard. */
  static readonly tenantMoveManifest = new SubscriptionsTenantMoveManifest();
}
