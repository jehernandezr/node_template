import { defineTopic } from '@contracts/platform';
import { AgreementsTopic } from '../enums/identifiers.enum.ts';
import {
  AgreementAcceptedEvent,
  AgreementRevokedEvent,
} from './agreements.events.ts';

/** Topic of the agreements events. Each service that reacts to a consent subscribes its own queue. */
export const AgreementsEventsTopic = defineTopic({
  name: AgreementsTopic.Events,
  events: [AgreementAcceptedEvent, AgreementRevokedEvent],
  description:
    'Agreements events: acceptances and withdrawn consents. Each service subscribes its own queue.',
});
