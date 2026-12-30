import { billingContract } from '@contracts/billing';
import { identityContract } from '@contracts/identity';
import { notificationsContract } from '@contracts/notifications';
import { reportsContract } from '@contracts/reports';
import { tasksContract } from '@contracts/tasks';
import { sagasContract } from '@contracts/sagas';
import { SignedInternalHttp, type ServiceDefinition } from '@platform/service';
import { ReportsServiceModule } from './reports-service.module.ts';
import { reportsConfigSchema, type ReportsConfig } from './reports.config.ts';
import { ProjectionsModule } from './modules/projections/projections.module.ts';
import { RunsModule } from './modules/runs/runs.module.ts';
import { REPORTS_ERROR_CATALOGS } from './shared/constants/reports-error-catalogs.constants.ts';

/**
 * Services reports calls over the internal API: `SignedInternalHttp` requires the URL of each in
 * `INTERNAL_API_BASE_URLS`, and the contract export writes them as the `callees` of reports in `topology.json`.
 */
export const REPORTS_CALLEES: readonly string[] = [
  identityContract.service,
  tasksContract.service,
  billingContract.service,
];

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
    sagasContract,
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
  internalApi: {
    http: (config, context) =>
      new SignedInternalHttp(REPORTS_CALLEES).settings(config, context),
  },
  errorCatalogs: REPORTS_ERROR_CATALOGS,
};
