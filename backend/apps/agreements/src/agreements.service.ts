import { billingContract } from '@contracts/billing';
import { filesContract } from '@contracts/files';
import { identityContract } from '@contracts/identity';
import { notificationsContract } from '@contracts/notifications';
import { sagasContract } from '@contracts/sagas';
import { agreementsContract } from '@contracts/agreements';
import { SignedInternalHttp, type ServiceDefinition } from '@platform/service';
import { AgreementsServiceModule } from './agreements-service.module.ts';
import {
  agreementsConfigSchema,
  type AgreementsConfig,
} from './agreements.config.ts';
import { AGREEMENTS_ERROR_CATALOGS } from './shared/constants/agreements-error-catalogs.constants.ts';
import { AgreementsModule } from './modules/agreements/agreements.module.ts';

/**
 * Services agreements calls over the internal API: `SignedInternalHttp` requires the URL of each in
 * `INTERNAL_API_BASE_URLS`, and the contract export writes them as the `callees` of agreements in `topology.json`.
 */
export const AGREEMENTS_CALLEES: readonly string[] = [
  filesContract.service,
  identityContract.service,
  notificationsContract.service,
];

// generated:modules:imports

/** agreements definition consumed by `ServiceBootstrap`, `ServiceMigrator` and the tests. */
export const agreementsService: ServiceDefinition<AgreementsConfig> = {
  name: agreementsContract.service,
  configSchema: agreementsConfigSchema,
  rootModule: AgreementsServiceModule,
  contract: agreementsContract,
  peerContracts: [
    identityContract,
    billingContract,
    sagasContract,
    notificationsContract,
    filesContract,
  ],
  migrations: {
    catalog: {
      entities: [],
      migrations: [...AgreementsModule.catalogMigrations],
    },
    shard: {
      entities: [],
      migrations: [
        ...AgreementsModule.shardMigrations,
        // generated:modules
      ],
    },
  },
  internalApi: {
    http: (config, context) =>
      new SignedInternalHttp(AGREEMENTS_CALLEES).settings(config, context),
  },
  errorCatalogs: AGREEMENTS_ERROR_CATALOGS,
};
