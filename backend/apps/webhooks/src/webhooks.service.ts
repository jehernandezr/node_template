import { billingContract } from '@contracts/billing';
import { filesContract } from '@contracts/files';
import { identityContract } from '@contracts/identity';
import { sagasContract } from '@contracts/sagas';
import { tasksContract } from '@contracts/tasks';
import { webhooksContract } from '@contracts/webhooks';
import {
  ServiceInternalTransport,
  SignedInternalHttp,
  type ServiceDefinition,
} from '@platform/service';
import { WebhooksServiceModule } from './webhooks-service.module.ts';
import { WEBHOOKS_CALLEES } from './shared/constants/webhooks-callees.constants.ts';
import {
  webhooksConfigSchema,
  type WebhooksConfig,
} from './webhooks.config.ts';
import { WEBHOOKS_ERROR_CATALOGS } from './shared/constants/webhooks-error-catalogs.constants.ts';
import { EndpointsModule } from './modules/endpoints/endpoints.module.ts';
// generated:modules:imports

/** webhooks definition consumed by `ServiceBootstrap`, `ServiceMigrator` and the tests. */
export const webhooksService: ServiceDefinition<WebhooksConfig> = {
  name: webhooksContract.service,
  configSchema: webhooksConfigSchema,
  rootModule: WebhooksServiceModule,
  contract: webhooksContract,
  peerContracts: [
    identityContract,
    billingContract,
    sagasContract,
    tasksContract,
    filesContract,
  ],
  migrations: {
    catalog: { entities: [], migrations: [] },
    shard: {
      entities: [],
      migrations: [
        ...EndpointsModule.shardMigrations,
        // generated:modules
      ],
    },
  },
  internalApi: {
    transport: ServiceInternalTransport.Http,
    http: (config, context) =>
      new SignedInternalHttp(WEBHOOKS_CALLEES).settings(config, context),
  },
  errorCatalogs: WEBHOOKS_ERROR_CATALOGS,
};
