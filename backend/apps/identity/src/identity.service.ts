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
import { IdentityServiceModule } from './identity-service.module.ts';
import {
  identityConfigSchema,
  type IdentityConfig,
} from './identity.config.ts';
import { AccessModule } from './modules/access/access.module.ts';
import { ApiKeysModule } from './modules/api-keys/api-keys.module.ts';
import { AuthenticationModule } from './modules/authentication/authentication.module.ts';
import { DevicesModule } from './modules/devices/devices.module.ts';
import { InvitationsModule } from './modules/invitations/invitations.module.ts';
import { MfaModule } from './modules/mfa/mfa.module.ts';
import { PasskeysModule } from './modules/passkeys/passkeys.module.ts';
import { PasswordsModule } from './modules/passwords/passwords.module.ts';
import { SessionsModule } from './modules/sessions/sessions.module.ts';
import { TenantMovesModule } from './modules/tenant-moves/tenant-moves.module.ts';
import { TenantsModule } from './modules/tenants/tenants.module.ts';
import { UsersModule } from './modules/users/users.module.ts';
import { IDENTITY_ERROR_CATALOGS } from './shared/constants/identity-error-catalogs.constants.ts';
import { CustomersModule } from './modules/customers/customers.module.ts';

/**
 * Services identity calls over the internal API: `SignedInternalHttp` requires the URL of each in
 * `INTERNAL_API_BASE_URLS`, and the contract export writes them as the `callees` of identity in `topology.json`.
 */
export const IDENTITY_CALLEES: readonly string[] = [
  billingContract.service,
  notificationsContract.service,
  tasksContract.service,
  reportsContract.service,
  sagasContract.service,
  filesContract.service,
  agreementsContract.service,
  webhooksContract.service,
];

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
    sagasContract,
    filesContract,
    agreementsContract,
    webhooksContract,
  ],
  migrations: {
    catalog: {
      entities: [],
      migrations: [
        ...UsersModule.catalogMigrations,
        ...PasskeysModule.catalogMigrations,
        ...TenantsModule.catalogMigrations,
        ...ApiKeysModule.catalogMigrations,
        ...TenantMovesModule.catalogMigrations,
        ...CustomersModule.catalogMigrations,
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
        ...CustomersModule.shardMigrations,
        // generated:modules
      ],
    },
  },
  internalApi: {
    http: (config, context) =>
      new SignedInternalHttp(IDENTITY_CALLEES).settings(config, context),
  },
  errorCatalogs: IDENTITY_ERROR_CATALOGS,
};
