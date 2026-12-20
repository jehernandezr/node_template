import { defineEvent } from '@contracts/platform';
import { IdentityEvent } from '../enums/identifiers.enum.ts';
import {
  CustomerGuestClaimedPayloadSchema,
  TenantCreatedPayloadSchema,
  TenantReactivatedPayloadSchema,
  TenantSuspendedPayloadSchema,
} from '../schemas/event.schema.ts';

export const TenantCreatedEvent = defineEvent({
  type: IdentityEvent.TenantCreated,
  payload: TenantCreatedPayloadSchema,
  description: 'A tenant was created.',
});

export const TenantSuspendedEvent = defineEvent({
  type: IdentityEvent.TenantSuspended,
  payload: TenantSuspendedPayloadSchema,
  description: 'A tenant was suspended and its tokens were revoked.',
});

export const TenantReactivatedEvent = defineEvent({
  type: IdentityEvent.TenantReactivated,
  payload: TenantReactivatedPayloadSchema,
  description: 'A suspended tenant was reactivated.',
});

export const CustomerGuestClaimedEvent = defineEvent({
  type: IdentityEvent.CustomerGuestClaimed,
  payload: CustomerGuestClaimedPayloadSchema,
  description:
    'A customer took a guest of the same email into their account; services move what the guest owns to the customer.',
});
