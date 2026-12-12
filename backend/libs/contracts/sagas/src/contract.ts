import { defineServiceContract } from '@contracts/platform';
import { SagasLimits } from './constants/sagas.constants.ts';
import {
  SagaType,
  SagasCall,
  SagasCommand,
  SagasQueue,
  SagasRoute,
} from './enums/identifiers.enum.ts';
import {
  SagasTenantDirectoryCalls,
  SagasTenantDirectoryDescribeCall,
  SagasTenantMoveCalls,
  SagasTenantSagasCall,
} from './contract-calls.ts';
import { StartQueue, StartSagaCommand } from './events/index.ts';
import { GetSagaRoute } from './http/saga.routes.ts';
import { GetSagaCall } from './internal/saga.calls.ts';
import * as schemas from './schemas/index.ts';

export * from './contract-calls.ts';

/** Contract of the sagas service: it starts, runs and reports every saga of the platform. */
export const sagasContract = defineServiceContract({
  service: 'sagas',
  description:
    'Sagas: starts, runs, recovers and reports every saga of the platform, and compensates the ones whose run died.',
  enums: { SagaType, SagasCall, SagasCommand, SagasQueue, SagasRoute },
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
  calls: {
    getSaga: GetSagaCall,
    ...SagasTenantMoveCalls,
    ...SagasTenantDirectoryCalls,
    tenantDirectoryDescribe: SagasTenantDirectoryDescribeCall,
    tenantSagas: SagasTenantSagasCall,
  },
  commands: { startSaga: StartSagaCommand },
  queues: { start: StartQueue },
});
