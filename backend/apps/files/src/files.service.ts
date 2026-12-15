import { billingContract } from '@contracts/billing';
import { identityContract } from '@contracts/identity';
import { sagasContract } from '@contracts/sagas';
import { filesContract } from '@contracts/files';
import {
  ServiceInternalTransport,
  SignedInternalHttp,
  type ServiceDefinition,
} from '@platform/service';
import { FilesServiceModule } from './files-service.module.ts';
import { FILES_CALLEES } from './shared/constants/files-callees.constants.ts';
import { filesConfigSchema, type FilesConfig } from './files.config.ts';
import { FILES_ERROR_CATALOGS } from './shared/constants/files-error-catalogs.constants.ts';
import { FilesModule } from './modules/files/files.module.ts';
// generated:modules:imports

/** files definition consumed by `ServiceBootstrap`, `ServiceMigrator` and the tests. */
export const filesService: ServiceDefinition<FilesConfig> = {
  name: filesContract.service,
  configSchema: filesConfigSchema,
  rootModule: FilesServiceModule,
  contract: filesContract,
  peerContracts: [identityContract, billingContract, sagasContract],
  migrations: {
    catalog: { entities: [], migrations: [] },
    shard: {
      entities: [],
      migrations: [
        ...FilesModule.shardMigrations,
        // generated:modules
      ],
    },
  },
  internalApi: {
    transport: ServiceInternalTransport.Http,
    http: (config, context) =>
      new SignedInternalHttp(FILES_CALLEES).settings(config, context),
  },
  errorCatalogs: FILES_ERROR_CATALOGS,
};
