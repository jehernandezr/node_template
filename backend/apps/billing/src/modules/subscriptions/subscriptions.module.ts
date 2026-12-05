import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { ShardKey } from '@platform/sharding';
import { AdvanceDunningJob } from './handlers/jobs/advance-dunning.job.js';
import { ChangePlan } from './application/use-cases/change-plan.use-case.js';
import { CloseSubscriptionPeriod } from './application/use-cases/close-subscription-period.use-case.js';
import { LocalSubscriptionsFacade } from './application/local-subscriptions.facade.js';
import { OpenSubscription } from './application/use-cases/open-subscription.use-case.js';
import { SubscriptionEvents } from './application/subscription-events.js';
import { SubscriptionStanding } from './application/subscription-standing.js';
import { SubscriptionsFacade } from './application/subscriptions.facade.js';
import { SubscriptionMaintenance } from './domain/ports/subscription-maintenance.js';
import { SubscriptionRepository } from './domain/ports/subscription.repository.js';
import { SubscriptionEntity } from './adapters/persistence/entities/subscription.entity.js';
import { TypeOrmSubscriptionMaintenance } from './adapters/persistence/typeorm-subscription-maintenance.js';
import { TypeOrmSubscriptionRepository } from './adapters/persistence/typeorm-subscription.repository.js';
import { SubscriptionsController } from './handlers/http/subscriptions.controller.js';
import { BillingSettings } from '../../billing.settings.js';
import { PlansModule } from '../plans/plans.module.js';
import { UsageModule } from '../usage/usage.module.js';

/** Each tenant's subscription: plan, periods, proration and delinquency. */
@Module({
  imports: [
    PlansModule,
    UsageModule,
    PersistenceModule.forFeature({
      entities: [SubscriptionEntity],
      sharding: { key: ShardKey.Tenant },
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
    OpenSubscription,
    ChangePlan,
    CloseSubscriptionPeriod,
    SubscriptionStanding,
    AdvanceDunningJob,
    { provide: SubscriptionsFacade, useClass: LocalSubscriptionsFacade },
  ],
  exports: [SubscriptionsFacade],
})
export class SubscriptionsModule {}
