import { Module } from '@nestjs/common';
import { PeriodUsage } from './application/period-usage.js';
import { CheckQuotaUseCase } from './application/use-cases/check-quota.use-case.js';
import { GetEntitlementsUseCase } from './application/use-cases/get-entitlements.use-case.js';
import { GetUsageOverviewUseCase } from './application/use-cases/get-usage-overview.use-case.js';
import { EntitlementsInternalHandler } from './handlers/entitlements.internal.js';
import { UsageController } from './handlers/usage.controller.js';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module.js';
import { UsageModule } from '../usage/usage.module.js';

/** Entitlements, quotas and period usage against the plan limits. */
@Module({
  imports: [SubscriptionsModule, UsageModule],
  controllers: [UsageController],
  providers: [
    PeriodUsage,
    GetEntitlementsUseCase,
    CheckQuotaUseCase,
    GetUsageOverviewUseCase,
    EntitlementsInternalHandler,
  ],
})
export class EntitlementsModule {}
