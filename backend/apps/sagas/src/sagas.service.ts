import { agreementsContract } from '@contracts/agreements';
import { webhooksContract } from '@contracts/webhooks';
import { filesContract } from '@contracts/files';
import { billingContract } from '@contracts/billing';
import { identityContract } from '@contracts/identity';
import { notificationsContract } from '@contracts/notifications';
import { reportsContract } from '@contracts/reports';
import { tasksContract } from '@contracts/tasks';
import { sagasContract } from '@contracts/sagas';
import { SignedInternalHttp, type ServiceDefinition } from '@platform/service';
import { SagaDirectoryEntity } from './modules/sagas/adapters/entities/saga-directory.entity.ts';
import { SagaInstanceEntity } from './modules/sagas/adapters/entities/saga-instance.entity.ts';
import { SagaStepLogEntity } from './modules/sagas/adapters/entities/saga-step-log.entity.ts';
import { CreateSagaSchema1795000000001 } from './modules/sagas/adapters/migrations/1795000000001-create-saga-schema.migration.ts';
import { CreateSagaDirectory1795000000101 } from './modules/sagas/adapters/migrations/catalog/1795000000101-create-saga-directory.migration.ts';
import { SagasServiceModule } from './sagas-service.module.ts';
import { sagasConfigSchema, type SagasConfig } from './sagas.config.ts';
import { SAGAS_ERROR_CATALOGS } from './shared/constants/sagas-error-catalogs.constants.ts';

/**
 * Services sagas calls over the internal API, every one a saga step reaches: `SignedInternalHttp` requires the URL of
 * each in `INTERNAL_API_BASE_URLS`, and the contract export writes them as the `callees` of sagas in `topology.json`.
 */
export const SAGAS_CALLEES: readonly string[] = [
  identityContract.service,
  tasksContract.service,
  notificationsContract.service,
  reportsContract.service,
  billingContract.service,
  filesContract.service,
  agreementsContract.service,
  webhooksContract.service,
];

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
    filesContract,
    agreementsContract,
    webhooksContract,
  ],
  migrations: {
    catalog: {
      entities: [SagaDirectoryEntity],
      migrations: [CreateSagaDirectory1795000000101],
    },
    shard: {
      entities: [SagaInstanceEntity, SagaStepLogEntity],
      migrations: [
        CreateSagaSchema1795000000001,
        // generated:modules
      ],
    },
  },
  internalApi: {
    http: (config, context) =>
      new SignedInternalHttp(SAGAS_CALLEES).settings(config, context),
  },
  errorCatalogs: SAGAS_ERROR_CATALOGS,
};
