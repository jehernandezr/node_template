import {
  defineServiceContract,
  defineTenantDirectoryRpcs,
  defineTenantDirectoryDescribeRpc,
  defineScheduledJobRpcs,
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
  MoveCompanyRoute,
  ListCompaniesRoute,
  ReactivateCompanyRoute,
  SuspendCompanyRoute,
} from './http/company.routes.ts';
import {
  ListScheduledJobRunsRoute,
  ListScheduledJobsRoute,
  RunScheduledJobRoute,
} from './http/scheduled-jobs.routes.ts';
import * as schemas from './schemas/index.ts';

/** The tenant move RPCs of backoffice-api, with their exact type to register and call them. */
export const BackofficeApiTenantMoveRpcs =
  defineTenantMoveRpcs('backoffice-api');

/** The scheduled job RPCs of backoffice-api, with their exact type to register and call them. */
export const BackofficeApiScheduledJobRpcs =
  defineScheduledJobRpcs('backoffice-api');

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
    'Backoffice BFF: reads the company list and console and changes company status, and lists and runs the scheduled jobs, through the internal API of every service for platform staff.',
  enums: { BackofficeApiRpc, BackofficeApiRoute },
  constants: { BackofficeApiLimits },
  schemas: {
    ListCompaniesRequest: schemas.ListCompaniesRequestSchema,
    CompanyPage: schemas.CompanyPageSchema,
    ChangeCompanyStatusRequest: schemas.ChangeCompanyStatusRequestSchema,
    InterveneCompanySagaRequest: schemas.InterveneCompanySagaRequestSchema,
    MoveCompanyRequest: schemas.MoveCompanyRequestSchema,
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
  },
  routes: {
    listCompanies: ListCompaniesRoute,
    getCompanyConsole: GetCompanyConsoleRoute,
    suspendCompany: SuspendCompanyRoute,
    reactivateCompany: ReactivateCompanyRoute,
    interveneCompanySaga: InterveneCompanySagaRoute,
    moveCompany: MoveCompanyRoute,
    listCompanyMoveTargets: ListCompanyMoveTargetsRoute,
    listScheduledJobs: ListScheduledJobsRoute,
    listScheduledJobRuns: ListScheduledJobRunsRoute,
    runScheduledJob: RunScheduledJobRoute,
  },
  rpcs: {
    ...BackofficeApiTenantMoveRpcs,
    ...BackofficeApiScheduledJobRpcs,
    ...BackofficeApiTenantDirectoryRpcs,
    tenantDirectoryDescribe: BackofficeApiTenantDirectoryDescribeRpc,
  },
});
