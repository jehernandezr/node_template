import { RecordUsageCommand } from '@contracts/billing';
import {
  defineServiceContract,
  defineTenantDirectoryCalls,
  defineTenantDirectoryDescribeCall,
  defineTenantSagasCall,
  defineTenantMoveCalls,
} from '@contracts/platform';
import { ReportsLimits } from './constants/reports.constants.ts';
import {
  ReportsCommand,
  ReportsErrorCode,
  ReportsEvent,
  ReportsCall,
  ReportsQueue,
  ReportsRoute,
  ReportsTopic,
} from './enums/identifiers.enum.ts';
import {
  ReportColumnKind,
  ReportFormat,
  ReportGranularity,
  ReportRunStatus,
  ReportType,
} from './enums/reports.enum.ts';
import { reportsErrorCatalog } from './errors/reports-error-catalog.ts';
import {
  ExecuteRunCommand,
  FinanceProjectionsQueue,
  ProjectionsQueue,
  ReportsEventsTopic,
  RunCompletedEvent,
  RunsQueue,
} from './events/index.ts';
import {
  EraseReportsUserDataCall,
  RestoreReportsUserDataCall,
} from './internal/report.calls.ts';
import {
  CreateRunRoute,
  DownloadRunRoute,
  GetRunRoute,
  ListCatalogRoute,
  ListRunsRoute,
} from './http/report.routes.ts';
import * as schemas from './schemas/index.ts';

/** The tenant move calls of reports, with their exact type to register and call them. */
export const ReportsTenantMoveCalls = defineTenantMoveCalls('reports');

/** The reports tenant directory describe call, with its exact type to register and call it. */
export const ReportsTenantDirectoryDescribeCall =
  defineTenantDirectoryDescribeCall('reports');

/** The reports call that lists a tenant's unsettled sagas, with its exact type to register and call it. */
export const ReportsTenantSagasCall = defineTenantSagasCall('reports');

/** The tenant directory calls of reports, with their exact type to register and call them. */
export const ReportsTenantDirectoryCalls =
  defineTenantDirectoryCalls('reports');

/** Contract of the reports service: report catalog, runs and event-driven projections. */
export const reportsContract = defineServiceContract({
  service: 'reports',
  description:
    'Reports on tenant data: catalog, runs computed in the background and stored result.',
  enums: {
    ReportType,
    ReportRunStatus,
    ReportFormat,
    ReportGranularity,
    ReportColumnKind,
    ReportsErrorCode,
    ReportsRoute,
    ReportsCall,
    ReportsEvent,
    ReportsCommand,
    ReportsTopic,
    ReportsQueue,
  },
  constants: { ReportsLimits },
  schemas: {
    ReportType: schemas.ReportTypeSchema,
    ReportRunStatus: schemas.ReportRunStatusSchema,
    ReportFormat: schemas.ReportFormatSchema,
    ReportGranularity: schemas.ReportGranularitySchema,
    RunCompletedPayload: schemas.RunCompletedPayloadSchema,
    ExecuteRunPayload: schemas.ExecuteRunPayloadSchema,
    ReportColumnKind: schemas.ReportColumnKindSchema,
    ReportParams: schemas.ReportParamsSchema,
    ReportColumn: schemas.ReportColumnSchema,
    ReportRow: schemas.ReportRowSchema,
    ReportResult: schemas.ReportResultSchema,
    ReportCatalogEntry: schemas.ReportCatalogEntrySchema,
    ReportCatalog: schemas.ReportCatalogSchema,
    CreateReportRunRequest: schemas.CreateReportRunRequestSchema,
    ReportRunCreated: schemas.ReportRunCreatedSchema,
    ReportRunSummary: schemas.ReportRunSummarySchema,
    ReportRunPage: schemas.ReportRunPageSchema,
    ListReportRunsRequest: schemas.ListReportRunsRequestSchema,
    GetReportRunRequest: schemas.GetReportRunRequestSchema,
    ReportRunDetail: schemas.ReportRunDetailSchema,
    DownloadReportRunRequest: schemas.DownloadReportRunRequestSchema,
    ReportDownload: schemas.ReportDownloadSchema,
    EraseReportsUserInput: schemas.EraseReportsUserInputSchema,
    EraseReportsUserResult: schemas.EraseReportsUserResultSchema,
    RestoreReportsUserInput: schemas.RestoreReportsUserInputSchema,
    RestoreReportsUserResult: schemas.RestoreReportsUserResultSchema,
  },
  routes: {
    listCatalog: ListCatalogRoute,
    createRun: CreateRunRoute,
    listRuns: ListRunsRoute,
    getRun: GetRunRoute,
    downloadRun: DownloadRunRoute,
  },
  calls: {
    eraseUserData: EraseReportsUserDataCall,
    restoreUserData: RestoreReportsUserDataCall,
    tenantMoveSync: ReportsTenantMoveCalls.tenantMoveSync,
    tenantMoveFinalize: ReportsTenantMoveCalls.tenantMoveFinalize,
    tenantMoveAbort: ReportsTenantMoveCalls.tenantMoveAbort,
    tenantMovePoint: ReportsTenantMoveCalls.tenantMovePoint,
    tenantMoveUnpoint: ReportsTenantMoveCalls.tenantMoveUnpoint,
    tenantMoveReopen: ReportsTenantMoveCalls.tenantMoveReopen,
    tenantMoveCleanup: ReportsTenantMoveCalls.tenantMoveCleanup,
    tenantDirectoryDescribe: ReportsTenantDirectoryDescribeCall,
    tenantSagas: ReportsTenantSagasCall,
    tenantDirectoryPlace: ReportsTenantDirectoryCalls.tenantDirectoryPlace,
    tenantDirectoryRemove: ReportsTenantDirectoryCalls.tenantDirectoryRemove,
  },
  events: { runCompleted: RunCompletedEvent },
  commands: { executeRun: ExecuteRunCommand },
  topics: { events: ReportsEventsTopic },
  queues: {
    runs: RunsQueue,
    projections: ProjectionsQueue,
    financeProjections: FinanceProjectionsQueue,
  },
  sends: [ExecuteRunCommand, RecordUsageCommand],
  errors: { ReportsErrorCode: reportsErrorCatalog },
});
