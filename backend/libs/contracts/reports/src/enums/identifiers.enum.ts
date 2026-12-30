/** Error codes of the reports service. */
export enum ReportsErrorCode {
  RunNotFound = 'REPORTS.RUN.NOT_FOUND',
  RunNotReady = 'REPORTS.RUN.NOT_READY',
  RunExpired = 'REPORTS.RUN.EXPIRED',
  RunComputationFailed = 'REPORTS.RUN.COMPUTATION_FAILED',
  RunTimedOut = 'REPORTS.RUN.TIMED_OUT',
  TypeUnknown = 'REPORTS.TYPE.UNKNOWN',
  ParamsInvalidRange = 'REPORTS.PARAMS.INVALID_RANGE',
  ResultTooLarge = 'REPORTS.RESULT.TOO_LARGE',
}

/** Identifiers of the public routes of reports. */
export enum ReportsRoute {
  ListCatalog = 'reports.catalog.list',
  CreateRun = 'reports.run.create',
  ListRuns = 'reports.run.list',
  GetRun = 'reports.run.get',
  DownloadRun = 'reports.run.download',
}

/** Identifiers of the internal RPCs of reports. */
export enum ReportsRpc {
  EraseUserData = 'reports.user-data.erase.v1',
  RestoreUserData = 'reports.user-data.restore.v1',
  TenantMoveSync = 'reports.tenant-move.sync.v1',
  TenantMoveFinalize = 'reports.tenant-move.finalize.v1',
  TenantMoveAbort = 'reports.tenant-move.abort.v1',
  TenantMovePoint = 'reports.tenant-move.point.v1',
  TenantMoveUnpoint = 'reports.tenant-move.unpoint.v1',
  TenantMoveReopen = 'reports.tenant-move.reopen.v1',
  TenantMoveCleanup = 'reports.tenant-move.cleanup.v1',
  TenantMoveErase = 'reports.tenant-move.erase.v1',
  TenantDirectoryDescribe = 'reports.tenant-directory.describe.v1',
  ScheduledJobsList = 'reports.jobs.list.v1',
  ScheduledJobRuns = 'reports.jobs.runs.v1',
  ScheduledJobRun = 'reports.jobs.run.v1',
  LongJobsList = 'reports.jobs.long-list.v1',
  LongJobCancel = 'reports.jobs.long-cancel.v1',
  FeatureFlagsList = 'reports.flags.list.v1',
  FeatureFlagPut = 'reports.flags.put.v1',
  FeatureFlagRemove = 'reports.flags.remove.v1',
  TenantDirectoryPlace = 'reports.tenant-directory.place.v1',
  TenantDirectoryRemove = 'reports.tenant-directory.remove.v1',
}

/** CloudEvents types of the events reports publishes. */
export enum ReportsEvent {
  RunCompleted = 'reports.run.completed.v1',
}

/** CloudEvents types of the commands reports handles. */
export enum ReportsCommand {
  ExecuteRun = 'reports.run.execute.v1',
}

/** Topics where reports publishes its events. */
export enum ReportsTopic {
  Events = 'reports-events',
}

/** Queues that reports consumes. */
export enum ReportsQueue {
  Runs = 'reports-runs',
  Projections = 'reports-projections',
  FinanceProjections = 'reports-finance-projections',
}

/**
 * Names of the notifications messages that reports consumes. They are repeated here
 * because notifications already imports reports and a contract cannot import
 * whoever imports it; `contracts-export` checks that they exist.
 */
export enum NotificationsReference {
  Topic = 'notifications-events',
  NotificationCreated = 'notifications.notification.created.v1',
}
