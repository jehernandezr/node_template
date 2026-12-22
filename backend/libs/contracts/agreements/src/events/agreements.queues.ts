import { defineQueue } from '@contracts/platform';
import { AgreementsQueue } from '../enums/identifiers.enum.ts';
import { AgreementAcceptedEvent } from './agreements.events.ts';
import { AgreementsEventsTopic } from './agreements.topics.ts';

/** The acceptances whose evidence PDF agreements still has to store in files. */
export const EvidenceQueue = defineQueue({
  name: AgreementsQueue.Evidence,
  subscriptions: [
    { topic: AgreementsEventsTopic, events: [AgreementAcceptedEvent] },
  ],
  description:
    'Each acceptance, so agreements writes its evidence PDF and stores it in files under a compliance lock.',
});
