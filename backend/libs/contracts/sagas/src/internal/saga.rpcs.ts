import { defineRpc } from '@contracts/platform';
import { SagasRpc } from '../enums/identifiers.enum.ts';
import {
  GetSagaRequestSchema,
  SagaLookupSchema,
} from '../schemas/saga.schema.ts';

/** Reads the status of a saga by its id, for the service that started it. */
export const GetSagaRpc = defineRpc({
  id: SagasRpc.GetSaga,
  input: GetSagaRequestSchema,
  output: SagaLookupSchema,
  idempotent: true,
  mutating: false,
  errors: [],
  timeoutMs: 3000,
  description: 'Gets the status of a saga, or null when it does not exist.',
});
