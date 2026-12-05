import { Module } from '@nestjs/common';
import { ValkeyUsageCounterStore } from '@platform/adapters-valkey';
import { ValkeyMeteringModule } from '@platform/adapters-valkey/nest';
import {
  billingContract,
  BillingTenantDirectoryOperations,
  BillingTenantMoveOperations,
} from '@contracts/billing';
import { HttpModule } from '@platform/http/nest';
import { MeteringModule } from '@platform/metering/nest';
import { RemoteIdentityAuthModule } from '@platform/service/nest';
import {
  TenantDirectoryModule,
  TenantMoveModule,
} from '@platform/tenant-move/nest';
import { BILLING_ERROR_CATALOGS } from './shared/constants/billing-error-catalogs.constants.js';
import { AccountsModule } from './modules/accounts/accounts.module.js';
import { EntitlementsModule } from './modules/entitlements/entitlements.module.js';
import { InvoicesModule } from './modules/invoices/invoices.module.js';
import { PaymentsModule } from './modules/payments/payments.module.js';
import { PlansModule } from './modules/plans/plans.module.js';
import { SubscriptionsModule } from './modules/subscriptions/subscriptions.module.js';
import { UsageModule } from './modules/usage/usage.module.js';
// generated:modules:imports

/** Root module of billing: plans, subscriptions, usage, invoices, payments and entitlements over the platform runtime. */
@Module({
  imports: [
    RemoteIdentityAuthModule,
    HttpModule.forRoot({
      contract: billingContract,
      catalogs: BILLING_ERROR_CATALOGS,
    }),
    ValkeyMeteringModule,
    MeteringModule.forRoot({
      service: billingContract.service,
      counters: ValkeyUsageCounterStore,
    }),
    PlansModule,
    UsageModule,
    SubscriptionsModule,
    PaymentsModule,
    InvoicesModule,
    EntitlementsModule,
    AccountsModule,
    TenantMoveModule.forFeature({
      operations: BillingTenantMoveOperations,
      manifests: [
        SubscriptionsModule.tenantMoveManifest,
        UsageModule.tenantMoveManifest,
        InvoicesModule.tenantMoveManifest,
        PaymentsModule.tenantMoveManifest,
        // generated:modules:manifests
      ],
    }),
    TenantDirectoryModule.forFeature({
      service: billingContract.service,
      manifests: [
        SubscriptionsModule.tenantMoveManifest,
        UsageModule.tenantMoveManifest,
        InvoicesModule.tenantMoveManifest,
        PaymentsModule.tenantMoveManifest,
        // generated:modules:manifests
      ],
      operations: BillingTenantDirectoryOperations,
    }),
    // generated:modules
  ],
})
export class BillingServiceModule {}
