import { defineCommand } from '@contracts/platform';
import { SagasCommand } from '../enums/identifiers.enum.ts';
import { StartSagaPayloadSchema } from '../schemas/saga.schema.ts';

/**
 * Starts a saga. The starter sends it through its outbox in the same transaction as the change that needs the saga,
 * and the sagas service records it once by its id.
 */
export const StartSagaCommand = defineCommand({
  type: SagasCommand.StartSaga,
  payload: StartSagaPayloadSchema,
  description:
    'Starts a saga of a type with its initial state. A second start with the same saga id changes nothing.',
});
