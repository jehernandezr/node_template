import { Module } from '@nestjs/common';
import { ValkeyUsageCounterStore } from '@platform/adapters-valkey';
import { ValkeyMeteringModule } from '@platform/adapters-valkey/nest';
import {
  billingContract,
  BillingTenantDirectoryDescribeCall,
  BillingTenantSagasCall,
  BillingTenantDirectoryCalls,
  BillingTenantMoveCalls,
} from '@contracts/billing';
import { HttpModule } from '@platform/http/nest';
import { MeteringModule } from '@platform/metering/nest';
import { RemoteIdentityAuthModule } from '@platform/service/nest';
import {
  TenantDirectoryDescribeModule,
  TenantDirectoryModule,
  TenantMoveModule,
} from '@platform/tenant-move/nest';
import { TenantSagasModule } from '@platform/saga/nest';
import { BILLING_ERROR_CATALOGS } from './shared/constants/billing-error-catalogs.constants.ts';
import { AccountsModule } from './modules/accounts/accounts.module.ts';
import { EntitlementsModule } from './modules/entitlements/entitlements.module.ts';
import { InvoicesModule } from './modules/invoices/invoices.module.ts';
import { PaymentsModule } from './modules/payments/payments.module.ts';
import { PlansModule } from './modules/plans/plans.module.ts';
import { SubscriptionsModule } from './modules/subscriptions/subscriptions.module.ts';
import { UsageModule } from './modules/usage/usage.module.ts';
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
      calls: BillingTenantMoveCalls,
      manifests: [
        SubscriptionsModule.tenantMoveManifest,
        UsageModule.tenantMoveManifest,
        InvoicesModule.tenantMoveManifest,
        PaymentsModule.tenantMoveManifest,
        // generated:modules:manifests
      ],
    }),
    TenantDirectoryDescribeModule.forFeature(
      BillingTenantDirectoryDescribeCall,
    ),
    TenantSagasModule.forFeature(BillingTenantSagasCall),
    TenantDirectoryModule.forFeature({
      service: billingContract.service,
      manifests: [
        SubscriptionsModule.tenantMoveManifest,
        UsageModule.tenantMoveManifest,
        InvoicesModule.tenantMoveManifest,
        PaymentsModule.tenantMoveManifest,
        // generated:modules:manifests
      ],
      calls: BillingTenantDirectoryCalls,
    }),
    // generated:modules
  ],
})
export class BillingServiceModule {}
