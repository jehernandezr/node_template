/** Identifiers of the internal RPCs of sagas. */
export enum SagasRpc {
  GetSaga = 'sagas.sagas.get.v1',
  TenantMoveSync = 'sagas.tenant-move.sync.v1',
  TenantMoveFinalize = 'sagas.tenant-move.finalize.v1',
  TenantMoveAbort = 'sagas.tenant-move.abort.v1',
  TenantMovePoint = 'sagas.tenant-move.point.v1',
  TenantMoveUnpoint = 'sagas.tenant-move.unpoint.v1',
  TenantMoveReopen = 'sagas.tenant-move.reopen.v1',
  TenantMoveCleanup = 'sagas.tenant-move.cleanup.v1',
  TenantMoveErase = 'sagas.tenant-move.erase.v1',
  TenantDirectoryPlace = 'sagas.tenant-directory.place.v1',
  TenantDirectoryRemove = 'sagas.tenant-directory.remove.v1',
  TenantDirectoryDescribe = 'sagas.tenant-directory.describe.v1',
  ScheduledJobsList = 'sagas.jobs.list.v1',
  ScheduledJobRuns = 'sagas.jobs.runs.v1',
  ScheduledJobRun = 'sagas.jobs.run.v1',
  LongJobsList = 'sagas.jobs.long-list.v1',
  LongJobCancel = 'sagas.jobs.long-cancel.v1',
  FeatureFlagsList = 'sagas.flags.list.v1',
  FeatureFlagPut = 'sagas.flags.put.v1',
  FeatureFlagRemove = 'sagas.flags.remove.v1',
  TenantSagasList = 'sagas.sagas.list-unsettled.v1',
  InterveneSaga = 'sagas.sagas.intervene.v1',
  ListRegionSagas = 'sagas.sagas.list-region.v1',
  DescribeSaga = 'sagas.sagas.describe.v1',
}

/** Error codes of the sagas service. */
export enum SagasErrorCode {
  SagaNotFound = 'SAGAS.SAGA.NOT_FOUND',
  SagaNotStopped = 'SAGAS.SAGA.NOT_STOPPED',
}

/** What an operator does to a saga that stopped for a person. */
export enum SagaIntervention {
  /** Runs the stopped step again, forward or compensating, with its recorded input and key. */
  Retry = 'retry',
  /** Undoes the finished steps of a saga that stopped going forward. */
  Compensate = 'compensate',
  /** Marks the saga settled by hand. */
  Resolve = 'resolve',
}

/** Identifiers of the HTTP routes of sagas. */
export enum SagasRoute {
  GetSaga = 'sagas.sagas.get',
}

/** Every saga the platform runs, named after the service that owns and runs it. */
export enum SagaType {
  TenantOnboarding = 'identity.tenant-onboarding',
  DeleteAccount = 'identity.delete-account',
  MoveTenant = 'identity.move-tenant',
  DeleteTenant = 'identity.delete-tenant',
}

/** Outcome of one attempt at a saga step. */
export enum SagaStepStatus {
  /** Sent; the answer is not known yet. */
  Dispatched = 'dispatched',
  Succeeded = 'succeeded',
  /** Refused for good: the call was not applied. */
  Failed = 'failed',
  /** Timed out or answered something unexpected: the call may have applied. */
  Uncertain = 'uncertain',
}
