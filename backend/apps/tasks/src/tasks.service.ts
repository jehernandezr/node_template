import { billingContract } from '@contracts/billing';
import { identityContract } from '@contracts/identity';
import { tasksContract } from '@contracts/tasks';
import { sagasContract } from '@contracts/sagas';
import { SignedInternalHttp, type ServiceDefinition } from '@platform/service';
import { TasksServiceModule } from './tasks-service.module.ts';
import { tasksConfigSchema, type TasksConfig } from './tasks.config.ts';
import { TasksModule } from './modules/tasks/tasks.module.ts';
import { TASKS_ERROR_CATALOGS } from './shared/constants/tasks-error-catalogs.constants.ts';

/**
 * Services tasks calls over the internal API: `SignedInternalHttp` requires the URL of each in
 * `INTERNAL_API_BASE_URLS`, and the contract export writes them as the `callees` of tasks in `topology.json`.
 */
export const TASKS_CALLEES: readonly string[] = [
  identityContract.service,
  billingContract.service,
];

// generated:modules:imports

/** tasks definition consumed by `ServiceBootstrap`, `ServiceMigrator` and the tests. */
export const tasksService: ServiceDefinition<TasksConfig> = {
  name: tasksContract.service,
  configSchema: tasksConfigSchema,
  rootModule: TasksServiceModule,
  contract: tasksContract,
  peerContracts: [identityContract, billingContract, sagasContract],
  migrations: {
    catalog: { entities: [], migrations: [] },
    shard: {
      entities: [],
      migrations: [
        ...TasksModule.shardMigrations,
        // generated:modules
      ],
    },
  },
  internalApi: {
    http: (config, context) =>
      new SignedInternalHttp(TASKS_CALLEES).settings(config, context),
  },
  errorCatalogs: TASKS_ERROR_CATALOGS,
};
