/** Identifiers of the internal RPCs of backoffice-api. */
export enum BackofficeApiRpc {
  TenantMoveSync = 'backoffice-api.tenant-move.sync.v1',
  TenantMoveFinalize = 'backoffice-api.tenant-move.finalize.v1',
  TenantMoveAbort = 'backoffice-api.tenant-move.abort.v1',
  TenantMovePoint = 'backoffice-api.tenant-move.point.v1',
  TenantMoveUnpoint = 'backoffice-api.tenant-move.unpoint.v1',
  TenantMoveReopen = 'backoffice-api.tenant-move.reopen.v1',
  TenantMoveCleanup = 'backoffice-api.tenant-move.cleanup.v1',
  TenantDirectoryPlace = 'backoffice-api.tenant-directory.place.v1',
  TenantDirectoryRemove = 'backoffice-api.tenant-directory.remove.v1',
  TenantDirectoryDescribe = 'backoffice-api.tenant-directory.describe.v1',
  ScheduledJobsList = 'backoffice-api.jobs.list.v1',
  ScheduledJobRuns = 'backoffice-api.jobs.runs.v1',
  ScheduledJobRun = 'backoffice-api.jobs.run.v1',
  FeatureFlagsList = 'backoffice-api.flags.list.v1',
  FeatureFlagPut = 'backoffice-api.flags.put.v1',
  FeatureFlagRemove = 'backoffice-api.flags.remove.v1',
}

/** Identifiers of the HTTP routes of backoffice-api. */
export enum BackofficeApiRoute {
  GetCompanyConsole = 'backoffice-api.company.get',
  ListCompanies = 'backoffice-api.company.list',
  SuspendCompany = 'backoffice-api.company.suspend',
  ReactivateCompany = 'backoffice-api.company.reactivate',
  InterveneCompanySaga = 'backoffice-api.company.saga.intervene',
  MoveCompany = 'backoffice-api.company.move',
  ListCompanyMoveTargets = 'backoffice-api.company.move-targets.list',
  ListScheduledJobs = 'backoffice-api.job.list',
  ListScheduledJobRuns = 'backoffice-api.job.runs.list',
  RunScheduledJob = 'backoffice-api.job.run',
  ListServiceFlags = 'backoffice-api.flag.list',
  PutServiceFlag = 'backoffice-api.flag.put',
  RemoveServiceFlag = 'backoffice-api.flag.remove',
  ListAgreements = 'backoffice-api.agreement.list',
  PublishAgreementVersion = 'backoffice-api.agreement.publish',
}
