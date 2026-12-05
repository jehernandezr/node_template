import { Module } from '@nestjs/common';
import { EntitlementsQuery } from './application/queries/entitlements.query.js';
import { EntitlementsInternalOperations } from './handlers/internal/entitlements.internal-operations.js';
import { UsageController } from './handlers/http/usage.controller.js';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module.js';
import { UsageModule } from '../usage/usage.module.js';

/** Entitlements, quotas and period usage against the plan limits. */
@Module({
  imports: [SubscriptionsModule, UsageModule],
  controllers: [UsageController],
  providers: [EntitlementsQuery, EntitlementsInternalOperations],
})
export class EntitlementsModule {}
