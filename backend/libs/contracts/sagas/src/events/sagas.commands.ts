import { defineCommand } from '@contracts/platform';
import { SagasCommand } from '../enums/identifiers.enum.ts';
import { StartSagaPayloadSchema } from '../schemas/saga.schema.ts';

/**
 * Retired: each service now starts its own sagas with `SagaManager`. It stays in the contract until no deployed
 * service sends it, and a later change removes it with its queue.
 */
export const StartSagaCommand = defineCommand({
  type: SagasCommand.StartSaga,
  payload: StartSagaPayloadSchema,
  description:
    'Retired: services start their own sagas. Kept until no deployed service sends it.',
});
