import {
  defineServiceContract,
  defineTenantDirectoryRpcs,
  defineTenantDirectoryDescribeRpc,
  defineScheduledJobRpcs,
  defineFeatureFlagRpcs,
  defineTenantMoveRpcs,
} from '@contracts/platform';
import { BackofficeApiLimits } from './constants/backoffice-api.constants.ts';
import {
  BackofficeApiRpc,
  BackofficeApiRoute,
} from './enums/identifiers.enum.ts';
import {
  GetCompanyConsoleRoute,
  InterveneCompanySagaRoute,
  ListCompanyMoveTargetsRoute,
  RevokeMemberSessionsRoute,
  MoveCompanyRoute,
  DeleteCompanyRoute,
  ListCompaniesRoute,
  ReactivateCompanyRoute,
  SuspendCompanyRoute,
  GetOverviewRoute,
} from './http/company.routes.ts';
import {
  ListScheduledJobRunsRoute,
  ListScheduledJobsRoute,
  RunScheduledJobRoute,
  ListLongJobsRoute,
  CancelLongJobRoute,
} from './http/scheduled-jobs.routes.ts';
import {
  ListServiceFlagsRoute,
  PutServiceFlagRoute,
  RemoveServiceFlagRoute,
} from './http/feature-flags.routes.ts';
import {
  ListAgreementsRoute,
  PublishAgreementVersionRoute,
} from './http/agreements.routes.ts';
import {
  AssignReconciliationExceptionRoute,
  ListReconciliationExceptionsRoute,
  ReconcileBillingPaymentsRoute,
  ResolveReconciliationExceptionRoute,
} from './http/reconciliation.routes.ts';
import {
  GetRegionSagaRoute,
  ListRegionSagasRoute,
} from './http/sagas.routes.ts';
import {
  ListDeadLetteredMessagesRoute,
  ListDeadLetterQueuesRoute,
  RedriveDeadLetterQueueRoute,
} from './http/dead-letters.routes.ts';
import * as schemas from './schemas/index.ts';

/** The tenant move RPCs of backoffice-api, with their exact type to register and call them. */
export const BackofficeApiTenantMoveRpcs =
  defineTenantMoveRpcs('backoffice-api');

/** The scheduled job RPCs of backoffice-api, with their exact type to register and call them. */
export const BackofficeApiScheduledJobRpcs =
  defineScheduledJobRpcs('backoffice-api');

/** The feature flag RPCs of backoffice-api, with their exact type to register and call them. */
export const BackofficeApiFeatureFlagRpcs =
  defineFeatureFlagRpcs('backoffice-api');

/** The tenant directory RPCs of backoffice-api, with their exact type to register and call them. */
export const BackofficeApiTenantDirectoryRpcs =
  defineTenantDirectoryRpcs('backoffice-api');

/** The backoffice-api tenant directory describe RPC, with its exact type to register and call it. */
export const BackofficeApiTenantDirectoryDescribeRpc =
  defineTenantDirectoryDescribeRpc('backoffice-api');

/** Contract of the backoffice-api service. Its routes, events and errors are added here with their enums. */
export const backofficeApiContract = defineServiceContract({
  service: 'backoffice-api',
  description:
    'Backoffice BFF: reads the company list and console and changes company status, lists and runs the scheduled jobs, lists and cancels the long jobs, reads and changes the feature flags, and works the reconciliation exceptions, through the internal API of every service for platform staff.',
  enums: { BackofficeApiRpc, BackofficeApiRoute },
  constants: { BackofficeApiLimits },
  schemas: {
    ListCompaniesRequest: schemas.ListCompaniesRequestSchema,
    CompanyPage: schemas.CompanyPageSchema,
    ChangeCompanyStatusRequest: schemas.ChangeCompanyStatusRequestSchema,
    RevokeMemberSessionsRequest: schemas.RevokeMemberSessionsRequestSchema,
    InterveneCompanySagaRequest: schemas.InterveneCompanySagaRequestSchema,
    MoveCompanyRequest: schemas.MoveCompanyRequestSchema,
    DeleteCompanyRequest: schemas.DeleteCompanyRequestSchema,
    ListCompanyMoveTargetsRequest: schemas.ListCompanyMoveTargetsRequestSchema,
    CompanyStatus: schemas.CompanyStatusSchema,
    GetCompanyConsoleRequest: schemas.GetCompanyConsoleRequestSchema,
    CompanyServicePlacement: schemas.CompanyServicePlacementSchema,
    CompanyServiceSagas: schemas.CompanyServiceSagasSchema,
    CompanyProfile: schemas.CompanyProfileSchema,
    CompanyBilling: schemas.CompanyBillingSchema,
    CompanyConsole: schemas.CompanyConsoleSchema,
    ServiceScheduledJobs: schemas.ServiceScheduledJobsSchema,
    ScheduledJobsOverview: schemas.ScheduledJobsOverviewSchema,
    ServiceJobRequest: schemas.ServiceJobRequestSchema,
    RunServiceJobRequest: schemas.RunServiceJobRequestSchema,
    ServiceLongJobsRequest: schemas.ServiceLongJobsRequestSchema,
    CancelServiceLongJobRequest: schemas.CancelServiceLongJobRequestSchema,
    ServiceFeatureFlags: schemas.ServiceFeatureFlagsSchema,
    ServiceFlagsRequest: schemas.ServiceFlagsRequestSchema,
    PutServiceFlagRequest: schemas.PutServiceFlagRequestSchema,
    RemoveServiceFlagRequest: schemas.RemoveServiceFlagRequestSchema,
    ServiceReconciliationExceptions:
      schemas.ServiceReconciliationExceptionsSchema,
    ReconciliationOverview: schemas.ReconciliationOverviewSchema,
    AssignReconciliationExceptionRequest:
      schemas.AssignReconciliationExceptionRequestSchema,
    ResolveReconciliationExceptionRequest:
      schemas.ResolveReconciliationExceptionRequestSchema,
    DeadLetterQueueRequest: schemas.DeadLetterQueueRequestSchema,
    RegionOverview: schemas.RegionOverviewSchema,
    RedriveDeadLetterQueueRequest: schemas.RedriveDeadLetterQueueRequestSchema,
  },
  routes: {
    listCompanies: ListCompaniesRoute,
    getCompanyConsole: GetCompanyConsoleRoute,
    suspendCompany: SuspendCompanyRoute,
    reactivateCompany: ReactivateCompanyRoute,
    interveneCompanySaga: InterveneCompanySagaRoute,
    moveCompany: MoveCompanyRoute,
    deleteCompany: DeleteCompanyRoute,
    listCompanyMoveTargets: ListCompanyMoveTargetsRoute,
    revokeMemberSessions: RevokeMemberSessionsRoute,
    listScheduledJobs: ListScheduledJobsRoute,
    listScheduledJobRuns: ListScheduledJobRunsRoute,
    runScheduledJob: RunScheduledJobRoute,
    listLongJobs: ListLongJobsRoute,
    cancelLongJob: CancelLongJobRoute,
    listServiceFlags: ListServiceFlagsRoute,
    putServiceFlag: PutServiceFlagRoute,
    removeServiceFlag: RemoveServiceFlagRoute,
    listAgreements: ListAgreementsRoute,
    publishAgreementVersion: PublishAgreementVersionRoute,
    listReconciliationExceptions: ListReconciliationExceptionsRoute,
    assignReconciliationException: AssignReconciliationExceptionRoute,
    resolveReconciliationException: ResolveReconciliationExceptionRoute,
    reconcileBillingPayments: ReconcileBillingPaymentsRoute,
    listRegionSagas: ListRegionSagasRoute,
    getRegionSaga: GetRegionSagaRoute,
    getOverview: GetOverviewRoute,
    listDeadLetterQueues: ListDeadLetterQueuesRoute,
    listDeadLetteredMessages: ListDeadLetteredMessagesRoute,
    redriveDeadLetterQueue: RedriveDeadLetterQueueRoute,
  },
  rpcs: {
    ...BackofficeApiTenantMoveRpcs,
    ...BackofficeApiScheduledJobRpcs,
    ...BackofficeApiFeatureFlagRpcs,
    ...BackofficeApiTenantDirectoryRpcs,
    tenantDirectoryDescribe: BackofficeApiTenantDirectoryDescribeRpc,
  },
});
