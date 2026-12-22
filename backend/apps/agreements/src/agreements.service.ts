import { billingContract } from '@contracts/billing';
import { filesContract } from '@contracts/files';
import { identityContract } from '@contracts/identity';
import { notificationsContract } from '@contracts/notifications';
import { sagasContract } from '@contracts/sagas';
import { agreementsContract } from '@contracts/agreements';
import {
  ServiceInternalTransport,
  SignedInternalHttp,
  type ServiceDefinition,
} from '@platform/service';
import { AgreementsServiceModule } from './agreements-service.module.ts';
import { AGREEMENTS_CALLEES } from './shared/constants/agreements-callees.constants.ts';
import {
  agreementsConfigSchema,
  type AgreementsConfig,
} from './agreements.config.ts';
import { AGREEMENTS_ERROR_CATALOGS } from './shared/constants/agreements-error-catalogs.constants.ts';
import { AgreementsModule } from './modules/agreements/agreements.module.ts';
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
    transport: ServiceInternalTransport.Http,
    http: (config, context) =>
      new SignedInternalHttp(AGREEMENTS_CALLEES).settings(config, context),
  },
  errorCatalogs: AGREEMENTS_ERROR_CATALOGS,
};
