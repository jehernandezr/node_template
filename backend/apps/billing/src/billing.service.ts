import { billingContract } from '@contracts/billing';
import { identityContract } from '@contracts/identity';
import { ShardKey } from '@platform/sharding';
import {
  ServiceInternalTransport,
  SignedInternalHttp,
  type ServiceDefinition,
} from '@platform/service';
import { BillingServiceModule } from './billing-service.module.js';
import { BILLING_CALLEES } from './shared/constants/billing-callees.constants.js';
import { billingConfigSchema, type BillingConfig } from './billing.config.js';
import { InvoicesModule } from './modules/invoices/invoices.module.js';
import { PaymentsModule } from './modules/payments/payments.module.js';
import { PlansModule } from './modules/plans/plans.module.js';
import { SubscriptionsModule } from './modules/subscriptions/subscriptions.module.js';
import { UsageModule } from './modules/usage/usage.module.js';
import { BILLING_ERROR_CATALOGS } from './shared/constants/billing-error-catalogs.constants.js';
// generated:modules:imports

/** Billing definition consumed by `ServiceBootstrap`, `ServiceMigrator` and the tests. */
export const billingService: ServiceDefinition<BillingConfig> = {
  name: billingContract.service,
  configSchema: billingConfigSchema,
  rootModule: BillingServiceModule,
  contract: billingContract,
  peerContracts: [identityContract],
  migrations: {
    catalog: { entities: [], migrations: PlansModule.catalogMigrations },
    shard: {
      entities: [],
      migrations: [
        ...SubscriptionsModule.shardMigrations,
        ...UsageModule.shardMigrations,
        ...InvoicesModule.shardMigrations,
        ...PaymentsModule.shardMigrations,
        // generated:modules
      ],
    },
  },
  sharding: { defaultKey: ShardKey.Tenant, requireScope: true },
  internalApi: {
    transport: ServiceInternalTransport.Http,
    http: (config, context) =>
      new SignedInternalHttp(BILLING_CALLEES).settings(config, context),
  },
  errorCatalogs: BILLING_ERROR_CATALOGS,
};
