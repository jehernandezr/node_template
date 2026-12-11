import { Module } from '@nestjs/common';
import { PeriodUsage } from './application/period-usage.ts';
import { CheckQuotaUseCase } from './application/check-quota.use-case.ts';
import { GetEntitlementsUseCase } from './application/get-entitlements.use-case.ts';
import { GetUsageOverviewUseCase } from './application/get-usage-overview.use-case.ts';
import { EntitlementsInternalHandler } from './handlers/entitlements.internal.ts';
import { UsageController } from './handlers/usage.controller.ts';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module.ts';
import { UsageModule } from '../usage/usage.module.ts';
import { InvoicesModule } from '../invoices/invoices.module.ts';
import { SummarizeUsageUseCase } from './application/summarize-usage.use-case.ts';

/** Entitlements, quotas and period usage against the plan limits. */
@Module({
  imports: [SubscriptionsModule, UsageModule, InvoicesModule],
  controllers: [UsageController],
  providers: [
    PeriodUsage,
    GetEntitlementsUseCase,
    CheckQuotaUseCase,
    GetUsageOverviewUseCase,
    SummarizeUsageUseCase,
    EntitlementsInternalHandler,
  ],
})
export class EntitlementsModule {}
