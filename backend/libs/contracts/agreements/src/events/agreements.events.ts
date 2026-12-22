import { defineEvent } from '@contracts/platform';
import { AgreementsEvent } from '../enums/identifiers.enum.ts';
import {
  AgreementAcceptedPayloadSchema,
  AgreementRevokedPayloadSchema,
} from '../schemas/event.schema.ts';

export const AgreementAcceptedEvent = defineEvent({
  type: AgreementsEvent.Accepted,
  payload: AgreementAcceptedPayloadSchema,
  description:
    'A version of an agreement was accepted; it can enable the permissions or features it protects.',
});

export const AgreementRevokedEvent = defineEvent({
  type: AgreementsEvent.Revoked,
  payload: AgreementRevokedPayloadSchema,
  description:
    'A revocable consent was withdrawn; what it enabled stops at once.',
});
