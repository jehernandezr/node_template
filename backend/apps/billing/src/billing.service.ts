import { billingContract } from '@contracts/billing';
import { identityContract } from '@contracts/identity';
import { ShardKey } from '@platform/sharding';
import {
  ServiceInternalTransport,
  SignedInternalHttp,
  type ServiceDefinition,
} from '@platform/service';
import { AppModule } from './app.module.js';
import { BILLING_CALLEES } from './shared/constants/billing-callees.constants.js';
import {
  billingConfigSchema,
  type BillingConfig,
} from './config/billing.config.js';
import { billingCatalogMigrations } from './database/catalog-migrations.js';
import { billingShardMigrations } from './database/shard-migrations.js';
import { BILLING_ERROR_CATALOGS } from './shared/constants/billing-error-catalogs.constants.js';

/** Billing definition consumed by `ServiceBootstrap`, `ServiceMigrator` and the tests. */
export const billingService: ServiceDefinition<BillingConfig> = {
  name: billingContract.service,
  configSchema: billingConfigSchema,
  rootModule: AppModule,
  contract: billingContract,
  peerContracts: [identityContract],
  migrations: {
    catalog: { entities: [], migrations: billingCatalogMigrations },
    shard: { entities: [], migrations: billingShardMigrations },
  },
  sharding: { defaultKey: ShardKey.Tenant, requireScope: true },
  internalApi: {
    transport: ServiceInternalTransport.Http,
    http: (config, context) =>
      new SignedInternalHttp(BILLING_CALLEES).settings(config, context),
  },
  errorCatalogs: BILLING_ERROR_CATALOGS,
};
