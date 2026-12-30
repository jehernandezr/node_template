import { agreementsContract } from '@contracts/agreements';
import { billingContract } from '@contracts/billing';
import { filesContract } from '@contracts/files';
import { identityContract } from '@contracts/identity';
import { notificationsContract } from '@contracts/notifications';
import { reportsContract } from '@contracts/reports';
import { tasksContract } from '@contracts/tasks';
import { backofficeApiContract } from '@contracts/backoffice-api';
import { sagasContract } from '@contracts/sagas';
import { SignedInternalHttp, type ServiceDefinition } from '@platform/service';
import { BackofficeApiServiceModule } from './backoffice-api-service.module.ts';
import {
  backofficeApiConfigSchema,
  type BackofficeApiConfig,
} from './backoffice-api.config.ts';
import { BACKOFFICE_API_ERROR_CATALOGS } from './shared/constants/backoffice-api-error-catalogs.constants.ts';

/**
 * Services backoffice-api calls over the internal API: `SignedInternalHttp` requires the URL of each in
 * `INTERNAL_API_BASE_URLS`, and the contract export writes them as the `callees` of backoffice-api in `topology.json`.
 */
export const BACKOFFICE_API_CALLEES: readonly string[] = [
  identityContract.service,
  billingContract.service,
  notificationsContract.service,
  reportsContract.service,
  tasksContract.service,
  sagasContract.service,
  filesContract.service,
  agreementsContract.service,
];

// generated:modules:imports

/** backoffice-api definition consumed by `ServiceBootstrap`, `ServiceMigrator` and the tests. */
export const backofficeApiService: ServiceDefinition<BackofficeApiConfig> = {
  name: backofficeApiContract.service,
  configSchema: backofficeApiConfigSchema,
  rootModule: BackofficeApiServiceModule,
  contract: backofficeApiContract,
  peerContracts: [
    identityContract,
    billingContract,
    notificationsContract,
    reportsContract,
    tasksContract,
    sagasContract,
    filesContract,
    agreementsContract,
  ],
  migrations: {
    catalog: { entities: [], migrations: [] },
    shard: {
      entities: [],
      migrations: [
        // generated:modules
      ],
    },
  },
  internalApi: {
    http: (config, context) =>
      new SignedInternalHttp(BACKOFFICE_API_CALLEES).settings(config, context),
  },
  errorCatalogs: BACKOFFICE_API_ERROR_CATALOGS,
};
