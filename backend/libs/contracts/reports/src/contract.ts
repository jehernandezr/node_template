import { RecordUsageCommand } from '@contracts/billing';
import {
  defineServiceContract,
  defineTenantDirectoryRpcs,
  defineTenantDirectoryDescribeRpc,
  defineScheduledJobRpcs,
  defineFeatureFlagRpcs,
  defineTenantMoveRpcs,
} from '@contracts/platform';
import { ReportsLimits } from './constants/reports.constants.ts';
import {
  ReportsCommand,
  ReportsErrorCode,
  ReportsEvent,
  ReportsRpc,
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
  EraseReportsUserDataRpc,
  RestoreReportsUserDataRpc,
} from './internal/report.rpcs.ts';
import {
  CreateRunRoute,
  DownloadRunRoute,
  GetRunRoute,
  ListCatalogRoute,
  ListRunsRoute,
} from './http/report.routes.ts';
import * as schemas from './schemas/index.ts';

/** The tenant move RPCs of reports, with their exact type to register and call them. */
export const ReportsTenantMoveRpcs = defineTenantMoveRpcs('reports');

/** The scheduled job RPCs of reports, with their exact type to register and call them. */
export const ReportsScheduledJobRpcs = defineScheduledJobRpcs('reports');

/** The feature flag RPCs of reports, with their exact type to register and call them. */
export const ReportsFeatureFlagRpcs = defineFeatureFlagRpcs('reports');

/** The reports tenant directory describe RPC, with its exact type to register and call it. */
export const ReportsTenantDirectoryDescribeRpc =
  defineTenantDirectoryDescribeRpc('reports');

/** The tenant directory RPCs of reports, with their exact type to register and call them. */
export const ReportsTenantDirectoryRpcs = defineTenantDirectoryRpcs('reports');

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
    ReportsRpc,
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
  rpcs: {
    eraseUserData: EraseReportsUserDataRpc,
    restoreUserData: RestoreReportsUserDataRpc,
    tenantMoveSync: ReportsTenantMoveRpcs.tenantMoveSync,
    tenantMoveFinalize: ReportsTenantMoveRpcs.tenantMoveFinalize,
    tenantMoveAbort: ReportsTenantMoveRpcs.tenantMoveAbort,
    tenantMovePoint: ReportsTenantMoveRpcs.tenantMovePoint,
    tenantMoveUnpoint: ReportsTenantMoveRpcs.tenantMoveUnpoint,
    tenantMoveReopen: ReportsTenantMoveRpcs.tenantMoveReopen,
    tenantMoveCleanup: ReportsTenantMoveRpcs.tenantMoveCleanup,
    tenantMoveErase: ReportsTenantMoveRpcs.tenantMoveErase,
    ...ReportsScheduledJobRpcs,
    ...ReportsFeatureFlagRpcs,
    tenantDirectoryDescribe: ReportsTenantDirectoryDescribeRpc,
    tenantDirectoryPlace: ReportsTenantDirectoryRpcs.tenantDirectoryPlace,
    tenantDirectoryRemove: ReportsTenantDirectoryRpcs.tenantDirectoryRemove,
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
