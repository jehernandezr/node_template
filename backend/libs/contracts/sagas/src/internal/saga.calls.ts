import { defineCall } from '@contracts/platform';
import { SagasCall } from '../enums/identifiers.enum.ts';
import {
  GetSagaRequestSchema,
  SagaLookupSchema,
} from '../schemas/saga.schema.ts';

/** Reads the status of a saga by its id, for the service that started it. */
export const GetSagaCall = defineCall({
  id: SagasCall.GetSaga,
  input: GetSagaRequestSchema,
  output: SagaLookupSchema,
  idempotent: true,
  mutating: false,
  errors: [],
  timeoutMs: 3000,
  description: 'Gets the status of a saga, or null when it does not exist.',
});
