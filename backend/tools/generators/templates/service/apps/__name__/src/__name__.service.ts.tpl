import { billingContract } from '@contracts/billing';
import { identityContract } from '@contracts/identity';
import { sagasContract } from '@contracts/sagas';
import { __nameCamel__Contract } from '@contracts/__name__';
import {
  ServiceInternalTransport,
  SignedInternalHttp,
  type ServiceDefinition,
} from '@platform/service';
import { __Name__ServiceModule } from './__name__-service.module.ts';
import { __NAME___CALLEES } from './shared/constants/__name__-callees.constants.ts';
import {
  __nameCamel__ConfigSchema,
  type __Name__Config,
} from './__name__.config.ts';
import { __NAME___ERROR_CATALOGS } from './shared/constants/__name__-error-catalogs.constants.ts';
// generated:modules:imports

/** __name__ definition consumed by `ServiceBootstrap`, `ServiceMigrator` and the tests. */
export const __nameCamel__Service: ServiceDefinition<__Name__Config> = {
  name: __nameCamel__Contract.service,
  configSchema: __nameCamel__ConfigSchema,
  rootModule: __Name__ServiceModule,
  contract: __nameCamel__Contract,
  peerContracts: [identityContract, billingContract, sagasContract],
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
      new SignedInternalHttp(__NAME___CALLEES).settings(config, context),
  },
  errorCatalogs: __NAME___ERROR_CATALOGS,
};
