import { defineTopic } from '@contracts/platform';
import { IdentityTopic } from '../enums/identifiers.enum.ts';
import { ApiKeyCreatedEvent, ApiKeyRevokedEvent } from './api-key.events.ts';
import { DeviceRegisteredEvent, DeviceRemovedEvent } from './device.events.ts';
import {
  MembershipChangedEvent,
  PermissionsChangedEvent,
} from './access.events.ts';
import { SecurityAlertRaisedEvent } from './security.events.ts';
import { SessionRevokedEvent, TokensRevokedEvent } from './identity.events.ts';
import {
  CustomerGuestClaimedEvent,
  TenantCreatedEvent,
  TenantReactivatedEvent,
  TenantSuspendedEvent,
} from './tenant.events.ts';
import {
  UserEmailChangedEvent,
  UserErasedEvent,
  UserReactivatedEvent,
  UserRegisteredEvent,
  UserSuspendedEvent,
} from './user.events.ts';

/** Topic of the identity events. Consumed by the real-time gateway and the services with a token cache. */
export const IdentityEventsTopic = defineTopic({
  name: IdentityTopic.Events,
  events: [
    SessionRevokedEvent,
    TokensRevokedEvent,
    UserRegisteredEvent,
    UserSuspendedEvent,
    UserReactivatedEvent,
    UserEmailChangedEvent,
    DeviceRegisteredEvent,
    DeviceRemovedEvent,
    TenantCreatedEvent,
    TenantSuspendedEvent,
    TenantReactivatedEvent,
    MembershipChangedEvent,
    PermissionsChangedEvent,
    ApiKeyCreatedEvent,
    ApiKeyRevokedEvent,
    SecurityAlertRaisedEvent,
    UserErasedEvent,
    CustomerGuestClaimedEvent,
  ],
  description:
    'Identity events: users, devices, tenants, memberships, API keys, sessions, alerts and claimed guests. Each service subscribes its own queue.',
});
