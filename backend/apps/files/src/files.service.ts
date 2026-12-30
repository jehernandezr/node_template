import { billingContract } from '@contracts/billing';
import { identityContract } from '@contracts/identity';
import { sagasContract } from '@contracts/sagas';
import { filesContract } from '@contracts/files';
import { SignedInternalHttp, type ServiceDefinition } from '@platform/service';
import { FilesServiceModule } from './files-service.module.ts';
import { filesConfigSchema, type FilesConfig } from './files.config.ts';
import { FILES_ERROR_CATALOGS } from './shared/constants/files-error-catalogs.constants.ts';
import { FilesModule } from './modules/files/files.module.ts';

/**
 * Services files calls over the internal API: `SignedInternalHttp` requires the URL of each in
 * `INTERNAL_API_BASE_URLS`, and the contract export writes them as the `callees` of files in `topology.json`.
 */
export const FILES_CALLEES: readonly string[] = [
  identityContract.service,
  billingContract.service,
];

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
    http: (config, context) =>
      new SignedInternalHttp(FILES_CALLEES).settings(config, context),
  },
  errorCatalogs: FILES_ERROR_CATALOGS,
};
