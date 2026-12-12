import { sagasContract } from '@contracts/sagas';
import { billingContract } from '@contracts/billing';
import { identityContract } from '@contracts/identity';
import { tasksContract } from '@contracts/tasks';
import {
  ServiceInternalTransport,
  SignedInternalHttp,
  type ServiceDefinition,
} from '@platform/service';
import { TasksServiceModule } from './tasks-service.module.ts';
import { TASKS_CALLEES } from './shared/constants/tasks-callees.constants.ts';
import { tasksConfigSchema, type TasksConfig } from './tasks.config.ts';
import { TasksModule } from './modules/tasks/tasks.module.ts';
import { TASKS_ERROR_CATALOGS } from './shared/constants/tasks-error-catalogs.constants.ts';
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
    transport: ServiceInternalTransport.Http,
    http: (config, context) =>
      new SignedInternalHttp(TASKS_CALLEES).settings(config, context),
  },
  errorCatalogs: TASKS_ERROR_CATALOGS,
};
