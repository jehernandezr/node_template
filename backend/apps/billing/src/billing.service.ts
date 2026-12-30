import { billingContract } from '@contracts/billing';
import { filesContract } from '@contracts/files';
import { identityContract } from '@contracts/identity';
import { sagasContract } from '@contracts/sagas';
import { SignedInternalHttp, type ServiceDefinition } from '@platform/service';
import { BillingServiceModule } from './billing-service.module.ts';
import { billingConfigSchema, type BillingConfig } from './billing.config.ts';
import { InvoicesModule } from './modules/invoices/invoices.module.ts';
import { PaymentsModule } from './modules/payments/payments.module.ts';
import { PlansModule } from './modules/plans/plans.module.ts';
import { SubscriptionsModule } from './modules/subscriptions/subscriptions.module.ts';
import { UsageModule } from './modules/usage/usage.module.ts';
import { BILLING_ERROR_CATALOGS } from './shared/constants/billing-error-catalogs.constants.ts';

/**
 * Services billing calls over the internal API: `SignedInternalHttp` requires the URL of each in
 * `INTERNAL_API_BASE_URLS`, and the contract export writes them as the `callees` of billing in `topology.json`.
 */
export const BILLING_CALLEES: readonly string[] = [
  filesContract.service,
  identityContract.service,
];

// generated:modules:imports

/** Billing definition consumed by `ServiceBootstrap`, `ServiceMigrator` and the tests. */
export const billingService: ServiceDefinition<BillingConfig> = {
  name: billingContract.service,
  configSchema: billingConfigSchema,
  rootModule: BillingServiceModule,
  contract: billingContract,
  peerContracts: [identityContract, sagasContract, filesContract],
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
  internalApi: {
    http: (config, context) =>
      new SignedInternalHttp(BILLING_CALLEES).settings(config, context),
  },
  errorCatalogs: BILLING_ERROR_CATALOGS,
};
