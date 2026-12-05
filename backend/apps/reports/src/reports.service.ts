import { billingContract } from '@contracts/billing';
import { identityContract } from '@contracts/identity';
import { notificationsContract } from '@contracts/notifications';
import { reportsContract } from '@contracts/reports';
import { tasksContract } from '@contracts/tasks';
import { ShardKey } from '@platform/sharding';
import {
  ServiceInternalTransport,
  SignedInternalHttp,
  type ServiceDefinition,
} from '@platform/service';
import { ReportsServiceModule } from './reports-service.module.js';
import { REPORTS_CALLEES } from './shared/constants/reports-callees.constants.js';
import { reportsConfigSchema, type ReportsConfig } from './reports.config.js';
import { ProjectionsModule } from './modules/projections/projections.module.js';
import { RunsModule } from './modules/runs/runs.module.js';
import { REPORTS_ERROR_CATALOGS } from './shared/constants/reports-error-catalogs.constants.js';
// generated:modules:imports

/** reports definition consumed by `ServiceBootstrap`, `ServiceMigrator` and the tests. */
export const reportsService: ServiceDefinition<ReportsConfig> = {
  name: reportsContract.service,
  configSchema: reportsConfigSchema,
  rootModule: ReportsServiceModule,
  contract: reportsContract,
  peerContracts: [
    identityContract,
    tasksContract,
    billingContract,
    notificationsContract,
  ],
  migrations: {
    catalog: { entities: [], migrations: [] },
    shard: {
      entities: [],
      migrations: [
        ...RunsModule.shardMigrations,
        ...ProjectionsModule.shardMigrations,
        // generated:modules
      ],
    },
  },
  sharding: { defaultKey: ShardKey.Tenant, requireScope: true },
  internalApi: {
    transport: ServiceInternalTransport.Http,
    http: (config, context) =>
      new SignedInternalHttp(REPORTS_CALLEES).settings(config, context),
  },
  errorCatalogs: REPORTS_ERROR_CATALOGS,
};
