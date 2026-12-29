import {
  Compensation,
  defineRpc,
  EmptySchema,
  TenantSagaLimits,
} from '@contracts/platform';
import { SagasErrorCode, SagasRpc } from '../enums/identifiers.enum.ts';
import {
  GetSagaRequestSchema,
  InterveneSagaRequestSchema,
  RegionSagasSchema,
  SagaDetailLookupSchema,
  SagaInterventionResultSchema,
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

/**
 * Applies an operator's decision to a saga of a tenant that stopped for a person: retry the stopped step, undo the
 * saga, or mark it settled. The saga's owner, or the sagas service's sweep, runs it again afterwards.
 */
export const InterveneSagaRpc = defineRpc({
  id: SagasRpc.InterveneSaga,
  input: InterveneSagaRequestSchema,
  output: SagaInterventionResultSchema,
  idempotent: false,
  compensatedBy: Compensation.None,
  compensationReason:
    'An operator decision on a stopped saga is reverted only by another decision.',
  errors: [SagasErrorCode.SagaNotFound, SagasErrorCode.SagaNotStopped],
  timeoutMs: 5000,
  description:
    'Retries, compensates or resolves a saga of a tenant that waits for a person.',
});

/** Lists the unfinished sagas of every tenant in the region, for the backoffice. */
export const ListRegionSagasRpc = defineRpc({
  id: SagasRpc.ListRegionSagas,
  input: EmptySchema,
  output: RegionSagasSchema,
  idempotent: true,
  mutating: false,
  errors: [],
  timeoutMs: TenantSagaLimits.listTimeoutMs,
  description:
    'Lists the unfinished sagas of every tenant, newest first, with their tenant.',
});

/** Reads a saga with its trace and its step journal, for the backoffice. */
export const DescribeSagaRpc = defineRpc({
  id: SagasRpc.DescribeSaga,
  input: GetSagaRequestSchema,
  output: SagaDetailLookupSchema,
  idempotent: true,
  mutating: false,
  errors: [],
  timeoutMs: 3000,
  description: 'Gets a saga with its steps, or null when it does not exist.',
});
