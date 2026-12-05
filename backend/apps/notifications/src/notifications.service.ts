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
import { NotificationsServiceModule } from './notifications-service.module.js';
import { NOTIFICATIONS_CALLEES } from './shared/constants/notifications-callees.constants.js';
import {
  notificationsConfigSchema,
  type NotificationsConfig,
} from './notifications.config.js';
import { DispatchModule } from './modules/dispatch/dispatch.module.js';
import { EmailModule } from './modules/email/email.module.js';
import { InboxModule } from './modules/inbox/inbox.module.js';
import { PreferencesModule } from './modules/preferences/preferences.module.js';
import { NOTIFICATIONS_ERROR_CATALOGS } from './shared/constants/notifications-error-catalogs.constants.js';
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
  sharding: { defaultKey: ShardKey.User, requireScope: true },
  internalApi: {
    transport: ServiceInternalTransport.Http,
    http: (config, context) =>
      new SignedInternalHttp(NOTIFICATIONS_CALLEES).settings(config, context),
  },
  errorCatalogs: NOTIFICATIONS_ERROR_CATALOGS,
};
