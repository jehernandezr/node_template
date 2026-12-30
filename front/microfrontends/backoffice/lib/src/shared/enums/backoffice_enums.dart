/// Enums shared by the backoffice screens and data.
///
/// The platform contracts (`package:contracts`) do not publish tenants, sagas
/// or dead-letter queues yet. When they do, these enums are replaced by the
/// generated ones.
library;

/// Lifecycle state of a tenant.
enum TenantStatus {
  /// Working normally.
  active,

  /// Blocked, for example for lack of payment.
  suspended,

  /// Being created.
  provisioning,

  /// Being deleted.
  deleting,
}

/// Status change an operator applies to a company, with a reason.
enum CompanyStatusChange {
  /// Suspends an active company: its users and tokens stop working.
  suspend,

  /// Reactivates a suspended company.
  reactivate,
}

/// Region where a tenant stores its data.
enum TenantRegion {
  /// Western Europe.
  euWest,

  /// Eastern United States.
  usEast,

  /// Eastern South America.
  saEast,
}

/// Saga states, including the ones that need a person.
enum SagaStatus {
  /// Running its steps.
  running,

  /// Paused before retrying a step.
  suspended,

  /// Finished successfully.
  completed,

  /// Undoing its steps.
  compensating,

  /// Finished undoing its steps.
  compensated,

  /// A compensation failed.
  compensationFailed,

  /// Needs a person to decide.
  requiresIntervention,

  /// A person settled it by hand.
  resolved,
}

/// Whether a step ran forward or as its compensation.
enum SagaDirection {
  /// The step itself.
  forward,

  /// The step that undoes it.
  compensation,
}

/// Result of one attempt at a step.
enum SagaStepStatus {
  /// Sent and not answered yet.
  dispatched,

  /// Answered with success.
  succeeded,

  /// Answered with an error.
  failed,

  /// Timed out or answered something unexpected: it may have applied.
  uncertain,
}

/// Manual actions an operator can apply to a saga. Each one needs a reason.
enum SagaManualAction {
  /// Retries the failed step.
  retryStep,

  /// Undoes the saga.
  forceCompensation,

  /// Marks it resolved by hand.
  markResolved,
}

/// Calls of the backoffice repository. A demo repository tags each call with
/// one so a scheduled failure can target a single operation.
enum BackofficeOperation {
  /// Loading the overview.
  overview,

  /// Listing companies.
  listCompanies,

  /// Suspending or reactivating a company.
  changeCompanyStatus,

  /// Loading one tenant.
  tenant,

  /// Loading the audit of a tenant.
  tenantAudit,

  /// Listing sagas.
  listSagas,

  /// Loading one saga.
  saga,

  /// Applying a manual action to a saga.
  applySagaAction,

  /// Listing the dead-letter queues.
  deadLetterQueues,

  /// Listing the messages of a queue.
  deadLetterMessages,

  /// Sending messages back to their queue.
  redrive,

  /// Loading the console of a company.
  companyConsole,

  /// Retrying, compensating or resolving a stopped saga of a company.
  interveneCompanySaga,

  /// Listing the shard groups a company can move to.
  companyMoveTargets,

  /// Moving a company to another shard group.
  moveCompany,

  /// Closing a suspended company for good.
  closeCompany,

  /// Listing the scheduled jobs of every service.
  listScheduledJobs,

  /// Reading the runs of a scheduled job.
  listJobRuns,

  /// Starting a manual run of a scheduled job.
  runJob,

  /// Listing the long jobs of a service.
  listLongJobs,

  /// Cancelling a long job.
  cancelLongJob,

  /// Listing the feature flag rules of a service.
  listServiceFlags,

  /// Storing the rule of a feature flag.
  putServiceFlag,

  /// Removing the stored rule of a feature flag.
  removeServiceFlag,

  /// Listing the agreements with their versions.
  listAgreements,

  /// Publishing a version of an agreement.
  publishAgreementVersion,

  /// Listing the open reconciliation exceptions of every service.
  listReconciliationExceptions,

  /// Giving a reconciliation exception to a person.
  assignReconciliationException,

  /// Resolving a reconciliation exception.
  resolveReconciliationException,
}

/// Sections of the backoffice, one per entry of its section navigation.
enum BackofficeSection {
  /// The overview.
  overview,

  /// The tenants.
  tenants,

  /// The sagas.
  sagas,

  /// The dead-letter queues.
  dlq,

  /// The scheduled jobs of every service.
  jobs,

  /// The long jobs of each service.
  longJobs,

  /// The feature flags of each service.
  flags,

  /// The agreements people and tenants accept.
  agreements,

  /// The reconciliation exceptions of every service.
  reconciliation,
}

/// The side of a reconciliation an unmatched movement comes from.
enum ReconciliationSideKind {
  /// The service's own records, such as paid invoices.
  internal,

  /// A statement from outside, such as a provider settlement line.
  external,
}

/// What started a run of a scheduled job.
enum JobRunTrigger {
  /// Its own schedule.
  schedule,

  /// An operator from the backoffice.
  manual,
}

/// Where a long job is in its life.
enum LongJobProgressState {
  /// Waiting for a worker.
  queued,

  /// A worker runs it.
  running,

  /// Its handler finished.
  succeeded,

  /// Its handler failed on every attempt.
  failed,

  /// Someone cancelled it.
  cancelled,
}

/// The answer to a manual run request.
enum JobRunStart {
  /// The run started.
  started,

  /// A run of the job was already in progress.
  alreadyRunning,

  /// The service has no job with that name.
  unknownJob,
}

/// What a request to store or remove a feature flag rule did.
enum FlagChange {
  /// The rule was stored.
  saved,

  /// The stored rule was removed.
  removed,

  /// No stored rule had that flag.
  notFound,

  /// The service reads its rules from its configuration.
  readOnly,

  /// The service already keeps the most rules it can.
  limitReached,
}
