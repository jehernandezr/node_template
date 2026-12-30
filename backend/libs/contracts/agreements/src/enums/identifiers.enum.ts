/** Error codes of the agreements service. */
export enum AgreementsErrorCode {
  AgreementNotFound = 'AGREEMENTS.AGREEMENT.NOT_FOUND',
  AgreementConflict = 'AGREEMENTS.AGREEMENT.CONFLICT',
  VersionNotFound = 'AGREEMENTS.VERSION.NOT_FOUND',
  VersionNotCurrent = 'AGREEMENTS.VERSION.NOT_CURRENT',
  VersionHashMismatch = 'AGREEMENTS.VERSION.HASH_MISMATCH',
  VersionOutOfOrder = 'AGREEMENTS.VERSION.OUT_OF_ORDER',
  NotInAudience = 'AGREEMENTS.ACCEPTANCE.NOT_IN_AUDIENCE',
  WrongSubject = 'AGREEMENTS.ACCEPTANCE.WRONG_SUBJECT',
  NotRevocable = 'AGREEMENTS.ACCEPTANCE.NOT_REVOCABLE',
  NotAccepted = 'AGREEMENTS.ACCEPTANCE.NOT_ACCEPTED',
  AcceptanceRequired = 'AGREEMENTS.ACCEPTANCE.REQUIRED',
  CodeRequired = 'AGREEMENTS.CODE.REQUIRED',
  CodeInvalid = 'AGREEMENTS.CODE.INVALID',
  CodeNotNeeded = 'AGREEMENTS.CODE.NOT_NEEDED',
  SignatureRequired = 'AGREEMENTS.SIGNATURE.REQUIRED',
  SignatureInvalid = 'AGREEMENTS.SIGNATURE.INVALID',
}

/** Identifiers of the public routes of agreements. */
export enum AgreementsRoute {
  ListPending = 'agreements.pending.list',
  ListAcceptances = 'agreements.acceptances.list',
  AcceptForUser = 'agreements.acceptance.user.create',
  AcceptForTenant = 'agreements.acceptance.tenant.create',
  RevokeForUser = 'agreements.revocation.user.create',
  RevokeForTenant = 'agreements.revocation.tenant.create',
  IssueCode = 'agreements.code.create',
}

/** Identifiers of the internal RPCs of agreements. */
export enum AgreementsRpc {
  TenantMoveSync = 'agreements.tenant-move.sync.v1',
  TenantMoveFinalize = 'agreements.tenant-move.finalize.v1',
  TenantMoveAbort = 'agreements.tenant-move.abort.v1',
  TenantMovePoint = 'agreements.tenant-move.point.v1',
  TenantMoveUnpoint = 'agreements.tenant-move.unpoint.v1',
  TenantMoveReopen = 'agreements.tenant-move.reopen.v1',
  TenantMoveCleanup = 'agreements.tenant-move.cleanup.v1',
  TenantMoveErase = 'agreements.tenant-move.erase.v1',
  TenantDirectoryPlace = 'agreements.tenant-directory.place.v1',
  TenantDirectoryRemove = 'agreements.tenant-directory.remove.v1',
  TenantDirectoryDescribe = 'agreements.tenant-directory.describe.v1',
  ScheduledJobsList = 'agreements.jobs.list.v1',
  ScheduledJobRuns = 'agreements.jobs.runs.v1',
  ScheduledJobRun = 'agreements.jobs.run.v1',
  LongJobsList = 'agreements.jobs.long-list.v1',
  LongJobCancel = 'agreements.jobs.long-cancel.v1',
  FeatureFlagsList = 'agreements.flags.list.v1',
  FeatureFlagPut = 'agreements.flags.put.v1',
  FeatureFlagRemove = 'agreements.flags.remove.v1',
  PublishVersion = 'agreements.versions.publish.v1',
  ListAgreements = 'agreements.agreements.list.v1',
  CheckPending = 'agreements.pending.check.v1',
}

/** CloudEvents types of the events agreements publishes. */
export enum AgreementsEvent {
  Accepted = 'agreements.agreement.accepted.v1',
  Revoked = 'agreements.agreement.revoked.v1',
}

/** Topics where agreements publishes its events. */
export enum AgreementsTopic {
  Events = 'agreements-events',
}

/** Queues agreements consumes. */
export enum AgreementsQueue {
  Evidence = 'agreements-evidence',
}
