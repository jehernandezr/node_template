import { Module } from '@nestjs/common';
import { EntitlementQueries } from './application/queries/entitlement-queries.js';
import { EntitlementsInternalOperations } from './handlers/internal/entitlements.internal-operations.js';
import { UsageController } from './handlers/http/usage.controller.js';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module.js';
import { UsageModule } from '../usage/usage.module.js';

/** Entitlements, quotas and period usage against the plan limits. */
@Module({
  imports: [SubscriptionsModule, UsageModule],
  controllers: [UsageController],
  providers: [EntitlementQueries, EntitlementsInternalOperations],
})
export class EntitlementsModule {}
