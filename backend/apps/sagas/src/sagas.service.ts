import { billingContract } from '@contracts/billing';
import { identityContract } from '@contracts/identity';
import { notificationsContract } from '@contracts/notifications';
import { reportsContract } from '@contracts/reports';
import { tasksContract } from '@contracts/tasks';
import {
  platformSagaCatalogEntities,
  platformSagaCatalogMigrations,
  platformSagaShardEntities,
  platformSagaShardMigrations,
} from '@platform/adapters-postgres';
import { sagasContract } from '@contracts/sagas';
import {
  ServiceInternalTransport,
  SignedInternalHttp,
  type ServiceDefinition,
} from '@platform/service';
import { SagasServiceModule } from './sagas-service.module.ts';
import { SAGAS_CALLEES } from './shared/constants/sagas-callees.constants.ts';
import { sagasConfigSchema, type SagasConfig } from './sagas.config.ts';
import { SAGAS_ERROR_CATALOGS } from './shared/constants/sagas-error-catalogs.constants.ts';
// generated:modules:imports

/**
 * sagas definition consumed by `ServiceBootstrap`, `ServiceMigrator` and the tests. Its shards hold the saga log
 * without row security: every saga lives under the home tenant whatever tenant it acts for.
 */
export const sagasService: ServiceDefinition<SagasConfig> = {
  name: sagasContract.service,
  configSchema: sagasConfigSchema,
  rootModule: SagasServiceModule,
  contract: sagasContract,
  peerContracts: [
    identityContract,
    tasksContract,
    notificationsContract,
    reportsContract,
    billingContract,
  ],
  migrations: {
    catalog: {
      entities: [...platformSagaCatalogEntities],
      migrations: [...platformSagaCatalogMigrations],
    },
    shard: {
      entities: [...platformSagaShardEntities],
      migrations: [
        ...platformSagaShardMigrations,
        // generated:modules
      ],
    },
  },
  internalApi: {
    transport: ServiceInternalTransport.Http,
    http: (config, context) =>
      new SignedInternalHttp(SAGAS_CALLEES).settings(config, context),
  },
  errorCatalogs: SAGAS_ERROR_CATALOGS,
};
