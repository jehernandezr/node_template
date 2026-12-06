import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { AdvanceDunningJob } from './handlers/advance-dunning.job.js';
import { AdvanceDunningUseCase } from './application/advance-dunning.use-case.js';
import { ChangePlanUseCase } from './application/change-plan.use-case.js';
import { CloseSubscriptionPeriodUseCase } from './application/close-subscription-period.use-case.js';
import { LocalSubscriptionsFacade } from './application/local-subscriptions.facade.js';
import { OpenSubscriptionUseCase } from './application/open-subscription.use-case.js';
import { SubscriptionEvents } from './application/subscription-events.js';
import { SubscriptionStanding } from './application/subscription-standing.js';
import { SubscriptionsFacade } from './application/subscriptions.facade.js';
import { SubscriptionMaintenance } from './ports/subscription-maintenance.js';
import { SubscriptionRepository } from './ports/subscription.repository.js';
import { SubscriptionEntity } from './adapters/entities/subscription.entity.js';
import { TypeOrmSubscriptionMaintenance } from './adapters/typeorm-subscription-maintenance.js';
import { TypeOrmSubscriptionRepository } from './adapters/typeorm-subscription.repository.js';
import { SubscriptionsController } from './handlers/subscriptions.controller.js';
import { BillingSettings } from '../../billing.settings.js';
import { PlansModule } from '../plans/plans.module.js';
import { UsageModule } from '../usage/usage.module.js';
import { subscriptionShardMigrations } from './adapters/migrations/index.js';
import { SubscriptionsTenantMoveManifest } from './adapters/subscriptions-tenant-move.manifest.js';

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
