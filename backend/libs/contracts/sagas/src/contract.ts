import { defineServiceContract } from '@contracts/platform';
import {
  SagaIntervention,
  SagaStepStatus,
  SagaType,
  SagasErrorCode,
  SagasRpc,
  SagasRoute,
} from './enums/identifiers.enum.ts';
import { sagasErrorCatalog } from './errors/sagas-error-catalog.ts';
import {
  SagasTenantDirectoryRpcs,
  SagasScheduledJobRpcs,
  SagasFeatureFlagRpcs,
  SagasTenantDirectoryDescribeRpc,
  SagasTenantMoveRpcs,
  SagasTenantSagasRpc,
} from './contract-rpcs.ts';
import { GetSagaRoute } from './http/saga.routes.ts';
import {
  DescribeSagaRpc,
  GetSagaRpc,
  InterveneSagaRpc,
  ListRegionSagasRpc,
} from './internal/saga.rpcs.ts';
import * as schemas from './schemas/index.ts';

export * from './contract-rpcs.ts';

/** Contract of the sagas service: it keeps the saga log of the region and reports the sagas in it. */
export const sagasContract = defineServiceContract({
  service: 'sagas',
  description:
    'Sagas: keeps the saga log of the region, reports its sagas and compensates the ones whose run died.',
  enums: {
    SagaType,
    SagasRpc,
    SagasRoute,
    SagasErrorCode,
    SagaIntervention,
    SagaStepStatus,
  },
  schemas: {
    SagaType: schemas.SagaTypeSchema,
    SagaStatus: schemas.SagaStatusSchema,
    TenantOnboardingState: schemas.TenantOnboardingStateSchema,
    DeleteAccountState: schemas.DeleteAccountStateSchema,
    MoveTenantState: schemas.MoveTenantStateSchema,
    GetSagaRequest: schemas.GetSagaRequestSchema,
    SagaSummary: schemas.SagaSummarySchema,
    SagaLookup: schemas.SagaLookupSchema,
    SagaIntervention: schemas.SagaInterventionSchema,
    InterveneSagaRequest: schemas.InterveneSagaRequestSchema,
    SagaInterventionResult: schemas.SagaInterventionResultSchema,
    RegionSaga: schemas.RegionSagaSchema,
    RegionSagas: schemas.RegionSagasSchema,
    SagaStep: schemas.SagaStepSchema,
    SagaDetail: schemas.SagaDetailSchema,
    SagaDetailLookup: schemas.SagaDetailLookupSchema,
  },
  routes: { getSaga: GetSagaRoute },
  rpcs: {
    getSaga: GetSagaRpc,
    interveneSaga: InterveneSagaRpc,
    listRegionSagas: ListRegionSagasRpc,
    describeSaga: DescribeSagaRpc,
    ...SagasTenantMoveRpcs,
    ...SagasScheduledJobRpcs,
    ...SagasFeatureFlagRpcs,
    ...SagasTenantDirectoryRpcs,
    tenantDirectoryDescribe: SagasTenantDirectoryDescribeRpc,
    tenantSagas: SagasTenantSagasRpc,
  },
  errors: { SagasErrorCode: sagasErrorCatalog },
});
