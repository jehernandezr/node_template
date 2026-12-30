import { billingContract } from '@contracts/billing';
import { identityContract } from '@contracts/identity';
import { notificationsContract } from '@contracts/notifications';
import { reportsContract } from '@contracts/reports';
import { tasksContract } from '@contracts/tasks';
import { sagasContract } from '@contracts/sagas';
import { SignedInternalHttp, type ServiceDefinition } from '@platform/service';
import { NotificationsServiceModule } from './notifications-service.module.ts';
import {
  notificationsConfigSchema,
  type NotificationsConfig,
} from './notifications.config.ts';
import { DispatchModule } from './modules/dispatch/dispatch.module.ts';
import { EmailModule } from './modules/email/email.module.ts';
import { InboxModule } from './modules/inbox/inbox.module.ts';
import { PreferencesModule } from './modules/preferences/preferences.module.ts';
import { NOTIFICATIONS_ERROR_CATALOGS } from './shared/constants/notifications-error-catalogs.constants.ts';

/**
 * Services notifications calls over the internal API: `SignedInternalHttp` requires the URL of each in
 * `INTERNAL_API_BASE_URLS`, and the contract export writes them as the `callees` of notifications in `topology.json`.
 */
export const NOTIFICATIONS_CALLEES: readonly string[] = [
  identityContract.service,
];

// generated:modules:imports

/** notifications definition consumed by `ServiceBootstrap`, `ServiceMigrator` and the tests. */
export const notificationsService: ServiceDefinition<NotificationsConfig> = {
  name: notificationsContract.service,
  configSchema: notificationsConfigSchema,
  rootModule: NotificationsServiceModule,
  contract: notificationsContract,
  peerContracts: [
    identityContract,
    tasksContract,
    billingContract,
    reportsContract,
    sagasContract,
  ],
  migrations: {
    catalog: { entities: [], migrations: EmailModule.catalogMigrations },
    shard: {
      entities: [],
      migrations: [
        ...PreferencesModule.shardMigrations,
        ...InboxModule.shardMigrations,
        ...DispatchModule.shardMigrations,
        // generated:modules
      ],
    },
  },
  internalApi: {
    http: (config, context) =>
      new SignedInternalHttp(NOTIFICATIONS_CALLEES).settings(config, context),
  },
  errorCatalogs: NOTIFICATIONS_ERROR_CATALOGS,
};
