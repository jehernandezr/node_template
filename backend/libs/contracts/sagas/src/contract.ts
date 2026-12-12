import { defineServiceContract } from '@contracts/platform';
import { SagasLimits } from './constants/sagas.constants.ts';
import {
  SagaType,
  SagasRpc,
  SagasCommand,
  SagasQueue,
  SagasRoute,
} from './enums/identifiers.enum.ts';
import {
  SagasTenantDirectoryRpcs,
  SagasTenantDirectoryDescribeRpc,
  SagasTenantMoveRpcs,
  SagasTenantSagasRpc,
} from './contract-rpcs.ts';
import { StartQueue, StartSagaCommand } from './events/index.ts';
import { GetSagaRoute } from './http/saga.routes.ts';
import { GetSagaRpc } from './internal/saga.rpcs.ts';
import * as schemas from './schemas/index.ts';

export * from './contract-rpcs.ts';

/** Contract of the sagas service: it starts, runs and reports every saga of the platform. */
export const sagasContract = defineServiceContract({
  service: 'sagas',
  description:
    'Sagas: starts, runs, recovers and reports every saga of the platform, and compensates the ones whose run died.',
  enums: { SagaType, SagasRpc, SagasCommand, SagasQueue, SagasRoute },
  constants: { SagasLimits },
  schemas: {
    SagaType: schemas.SagaTypeSchema,
    SagaStatus: schemas.SagaStatusSchema,
    TenantOnboardingState: schemas.TenantOnboardingStateSchema,
    DeleteAccountState: schemas.DeleteAccountStateSchema,
    MoveTenantState: schemas.MoveTenantStateSchema,
    TenantOnboardingStart: schemas.TenantOnboardingStartSchema,
    DeleteAccountStart: schemas.DeleteAccountStartSchema,
    MoveTenantStart: schemas.MoveTenantStartSchema,
    SagaStart: schemas.SagaStartSchema,
    StartSagaPayload: schemas.StartSagaPayloadSchema,
    GetSagaRequest: schemas.GetSagaRequestSchema,
    SagaSummary: schemas.SagaSummarySchema,
    SagaLookup: schemas.SagaLookupSchema,
  },
  routes: { getSaga: GetSagaRoute },
  rpcs: {
    getSaga: GetSagaRpc,
    ...SagasTenantMoveRpcs,
    ...SagasTenantDirectoryRpcs,
    tenantDirectoryDescribe: SagasTenantDirectoryDescribeRpc,
    tenantSagas: SagasTenantSagasRpc,
  },
  commands: { startSaga: StartSagaCommand },
  queues: { start: StartQueue },
});
