import { agreementsContract } from '@contracts/agreements';
import { billingContract } from '@contracts/billing';
import { filesContract } from '@contracts/files';
import { identityContract } from '@contracts/identity';
import { notificationsContract } from '@contracts/notifications';
import { reportsContract } from '@contracts/reports';
import { tasksContract } from '@contracts/tasks';
import { backofficeApiContract } from '@contracts/backoffice-api';
import { sagasContract } from '@contracts/sagas';
import {
  ServiceInternalTransport,
  SignedInternalHttp,
  type ServiceDefinition,
} from '@platform/service';
import { BackofficeApiServiceModule } from './backoffice-api-service.module.ts';
import { BACKOFFICE_API_CALLEES } from './shared/constants/backoffice-api-callees.constants.ts';
import {
  backofficeApiConfigSchema,
  type BackofficeApiConfig,
} from './backoffice-api.config.ts';
import { BACKOFFICE_API_ERROR_CATALOGS } from './shared/constants/backoffice-api-error-catalogs.constants.ts';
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
    transport: ServiceInternalTransport.Http,
    http: (config, context) =>
      new SignedInternalHttp(BACKOFFICE_API_CALLEES).settings(config, context),
  },
  errorCatalogs: BACKOFFICE_API_ERROR_CATALOGS,
};
