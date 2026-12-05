import { billingContract } from '@contracts/billing';
import { identityContract } from '@contracts/identity';
import { tasksContract } from '@contracts/tasks';
import { ShardKey } from '@platform/sharding';
import {
  ServiceInternalTransport,
  SignedInternalHttp,
  type ServiceDefinition,
} from '@platform/service';
import { TasksServiceModule } from './tasks-service.module.js';
import { TASKS_CALLEES } from './shared/constants/tasks-callees.constants.js';
import { tasksConfigSchema, type TasksConfig } from './tasks.config.js';
import { TasksModule } from './modules/tasks/tasks.module.js';
import { TASKS_ERROR_CATALOGS } from './shared/constants/tasks-error-catalogs.constants.js';
// generated:modules:imports

/** tasks definition consumed by `ServiceBootstrap`, `ServiceMigrator` and the tests. */
export const tasksService: ServiceDefinition<TasksConfig> = {
  name: tasksContract.service,
  configSchema: tasksConfigSchema,
  rootModule: TasksServiceModule,
  contract: tasksContract,
  peerContracts: [identityContract, billingContract],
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
  sharding: { defaultKey: ShardKey.Tenant, requireScope: true },
  internalApi: {
    transport: ServiceInternalTransport.Http,
    http: (config, context) =>
      new SignedInternalHttp(TASKS_CALLEES).settings(config, context),
  },
  errorCatalogs: TASKS_ERROR_CATALOGS,
};
