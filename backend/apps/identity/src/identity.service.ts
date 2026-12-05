import { billingContract } from '@contracts/billing';
import { identityContract } from '@contracts/identity';
import { notificationsContract } from '@contracts/notifications';
import { reportsContract } from '@contracts/reports';
import { tasksContract } from '@contracts/tasks';
import { ShardKey } from '@platform/sharding';
import {
  ServiceInternalTransport,
  SignedInternalHttp,
  type ServiceDefinition,
} from '@platform/service';
import { IdentityServiceModule } from './identity-service.module.js';
import { IDENTITY_CALLEES } from './shared/constants/identity-callees.constants.js';
import {
  identityConfigSchema,
  type IdentityConfig,
} from './identity.config.js';
import { AccessModule } from './modules/access/access.module.js';
import { ApiKeysModule } from './modules/api-keys/api-keys.module.js';
import { AuthenticationModule } from './modules/authentication/authentication.module.js';
import { DevicesModule } from './modules/devices/devices.module.js';
import { InvitationsModule } from './modules/invitations/invitations.module.js';
import { MfaModule } from './modules/mfa/mfa.module.js';
import { PasskeysModule } from './modules/passkeys/passkeys.module.js';
import { PasswordsModule } from './modules/passwords/passwords.module.js';
import { SagasModule } from './modules/sagas/sagas.module.js';
import { SessionsModule } from './modules/sessions/sessions.module.js';
import { TenantMovesModule } from './modules/tenant-moves/tenant-moves.module.js';
import { TenantsModule } from './modules/tenants/tenants.module.js';
import { UsersModule } from './modules/users/users.module.js';
import { IDENTITY_ERROR_CATALOGS } from './shared/constants/identity-error-catalogs.constants.js';
// generated:modules:imports

/** Identity definition consumed by `ServiceBootstrap`, `ServiceMigrator` and the tests. */
export const identityService: ServiceDefinition<IdentityConfig> = {
  name: identityContract.service,
  configSchema: identityConfigSchema,
  rootModule: IdentityServiceModule,
  contract: identityContract,
  peerContracts: [
    billingContract,
    notificationsContract,
    tasksContract,
    reportsContract,
  ],
  migrations: {
    catalog: {
      entities: [],
      migrations: [
        ...UsersModule.catalogMigrations,
        ...PasskeysModule.catalogMigrations,
        ...TenantsModule.catalogMigrations,
        ...ApiKeysModule.catalogMigrations,
        ...SagasModule.catalogMigrations,
        ...TenantMovesModule.catalogMigrations,
      ],
    },
    shard: {
      entities: [],
      migrations: [
        ...UsersModule.shardMigrations,
        ...PasswordsModule.shardMigrations,
        ...AuthenticationModule.shardMigrations,
        ...DevicesModule.shardMigrations,
        ...MfaModule.shardMigrations,
        ...PasskeysModule.shardMigrations,
        ...SessionsModule.shardMigrations,
        ...TenantsModule.shardMigrations,
        ...AccessModule.shardMigrations,
        ...InvitationsModule.shardMigrations,
        ...ApiKeysModule.shardMigrations,
        // generated:modules
      ],
    },
  },
  sharding: { defaultKey: ShardKey.Tenant, requireScope: true },
  internalApi: {
    transport: ServiceInternalTransport.Http,
    http: (config, context) =>
      new SignedInternalHttp(IDENTITY_CALLEES).settings(config, context),
  },
  errorCatalogs: IDENTITY_ERROR_CATALOGS,
};
