import { IdentityErrorCode } from '@contracts/identity';
import { runServiceContractConformance } from '@contracts/platform/test-utils';
import { notificationsContract } from '../contract.ts';
import {
  NotificationsErrorCode,
  NotificationsEvent,
  NotificationsRoute,
  NotificationsRpc,
} from '../enums/identifiers.enum.ts';
import { notificationsErrorCatalog } from '../errors/notifications-error-catalog.ts';

runServiceContractConformance('notificationsContract', {
  contract: notificationsContract,
  routes: Object.values(NotificationsRoute),
  rpcs: Object.values(NotificationsRpc),
  events: Object.values(NotificationsEvent),
  commands: [],
  errorCodes: Object.values(NotificationsErrorCode),
  errorCatalog: notificationsErrorCatalog,
  foreignErrorCodes: [...Object.values(IdentityErrorCode)],
});
