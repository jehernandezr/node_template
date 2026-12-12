import { defineCommandReference } from '@contracts/platform';
import { SagasReference } from '../enums/identifiers.enum.ts';

/** Sagas command with which identity starts the onboarding, the account deletion and the tenant move. */
export const StartSagaReference = defineCommandReference({
  type: SagasReference.StartSaga,
  description: 'Starts a saga identity needs, from its outbox.',
});
