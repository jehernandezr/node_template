// ignore_for_file: deprecated_member_use

// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'backoffice_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class BackofficeLocalizationsEn extends BackofficeLocalizations {
  BackofficeLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get navOverview => 'Overview';

  @override
  String get navTenants => 'Tenants';

  @override
  String get navSagas => 'Sagas';

  @override
  String get navDlq => 'Dead-letter queues';

  @override
  String get loadError => 'Could not load the information. Try again.';

  @override
  String get notFound => 'We could not find this record.';

  @override
  String get filterStatus => 'Status';

  @override
  String get auditTitle => 'Audit';

  @override
  String get auditEmpty => 'No audit records.';

  @override
  String get overviewTitle => 'Backoffice';

  @override
  String get overviewSubtitle => 'Platform status right now.';

  @override
  String get cardTenants => 'Tenants';

  @override
  String get cardSagas => 'Sagas that need intervention';

  @override
  String get cardDlq => 'Messages in dead-letter queues';

  @override
  String get cardOpen => 'View details';

  @override
  String get tenantsTitle => 'Tenants';

  @override
  String get tenantSearchLabel => 'Search by name or slug';

  @override
  String get tenantsEmpty => 'No tenant matches the filters.';

  @override
  String get tenantDetailTitle => 'Tenant details';

  @override
  String get tenantStatusActive => 'Active';

  @override
  String get tenantStatusSuspended => 'Suspended';

  @override
  String get tenantStatusProvisioning => 'Provisioning';

  @override
  String get tenantStatusDeleting => 'Deleting';

  @override
  String get regionEuWest => 'Western Europe';

  @override
  String get regionUsEast => 'US East';

  @override
  String get regionSaEast => 'South America East';

  @override
  String get sagasTitle => 'Sagas';

  @override
  String get sagasEmpty => 'No sagas with this status.';

  @override
  String get sagaDetailTitle => 'Saga details';

  @override
  String get sagaSteps => 'Steps';

  @override
  String get sagaStepsEmpty => 'The saga has not run any step yet.';

  @override
  String get sagaManualActions => 'Manual actions';

  @override
  String get sagaIntervention => 'Needs intervention';

  @override
  String get sagaActionDone => 'Action recorded in the audit log.';

  @override
  String get companySuspend => 'Suspend company';

  @override
  String get companyReactivate => 'Reactivate company';

  @override
  String get companyStatusChanged =>
      'Company status updated and recorded in the audit log.';

  @override
  String get reasonLabel => 'Reason (required)';

  @override
  String get reasonHelp =>
      'Explain why you are doing this action. It is recorded in the audit log.';

  @override
  String get sagaStatusRunning => 'Running';

  @override
  String get sagaStatusSuspended => 'Suspended';

  @override
  String get sagaStatusCompleted => 'Completed';

  @override
  String get sagaStatusCompensating => 'Compensating';

  @override
  String get sagaStatusCompensated => 'Compensated';

  @override
  String get sagaStatusCompensationFailed => 'Compensation failed';

  @override
  String get sagaStatusRequiresIntervention => 'Needs intervention';

  @override
  String get sagaStatusResolved => 'Resolved by hand';

  @override
  String get sagaDirectionForward => 'Forward';

  @override
  String get sagaDirectionCompensation => 'Compensation';

  @override
  String get stepStatusDispatched => 'Dispatched';

  @override
  String get stepStatusSucceeded => 'Succeeded';

  @override
  String get stepStatusUncertain => 'Uncertain';

  @override
  String get stepStatusFailed => 'Failed';

  @override
  String get manualActionRetryStep => 'Retry step';

  @override
  String get manualActionForceCompensation => 'Force compensation';

  @override
  String get manualActionMarkResolved => 'Mark as resolved';

  @override
  String sagaStepLabel(int order, String operation) {
    return '$order. $operation';
  }

  @override
  String get dlqTitle => 'Dead-letter queues';

  @override
  String get dlqSubtitle => 'Messages that exhausted their retries.';

  @override
  String get dlqEmpty => 'No queues configured.';

  @override
  String get dlqSelectQueue => 'Choose a queue to see its messages.';

  @override
  String get dlqMessagesEmpty => 'The queue has no messages.';

  @override
  String get dlqRedrive => 'Redrive';

  @override
  String get dlqRedriveTitle => 'Redrive messages';

  @override
  String dlqMessagesCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count messages',
      one: '1 message',
    );
    return '$_temp0';
  }

  @override
  String dlqReceiveCount(int count) {
    return 'Receives: $count';
  }

  @override
  String dlqRedriveConfirm(int count, String queue) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count messages',
      one: '1 message',
    );
    return '$_temp0 from \"$queue\" will be moved back to their source queue. Check the first error before continuing.';
  }

  @override
  String dlqRedriveDone(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count messages redriven.',
      one: '1 message redriven.',
    );
    return '$_temp0';
  }

  @override
  String get navSectionsLabel => 'Backoffice sections';

  @override
  String get valueNone => '-';

  @override
  String get filterStatusAll => 'All';

  @override
  String auditActorLine(String actor) {
    return 'Actor: $actor';
  }

  @override
  String auditEntityLine(String entity) {
    return 'Entity: $entity';
  }

  @override
  String traceIdLine(String traceId) {
    return 'Trace ID: $traceId';
  }

  @override
  String overviewCount(int count) {
    return '$count';
  }

  @override
  String tenantPlanLine(String plan) {
    return 'Plan: $plan';
  }

  @override
  String tenantRegionLine(String region) {
    return 'Region: $region';
  }

  @override
  String tenantShardGroupLine(String shardGroup) {
    return 'Shard group: $shardGroup';
  }

  @override
  String tenantUsersLine(int count) {
    return 'Users: $count';
  }

  @override
  String sagaTypeLine(String type) {
    return 'Type: $type';
  }

  @override
  String sagaTenantLine(String tenantId) {
    return 'Tenant: $tenantId';
  }

  @override
  String sagaCurrentStepLine(String operation) {
    return 'Last step: $operation';
  }

  @override
  String sagaUpdatedLine(String updatedAt) {
    return 'Updated: $updatedAt';
  }

  @override
  String sagaErrorCodeLine(String code) {
    return 'Error code: $code';
  }

  @override
  String dlqMessagesHeading(String queue) {
    return 'Messages: $queue';
  }

  @override
  String dlqMessageTypeLine(String type) {
    return 'Type: $type';
  }

  @override
  String dlqFirstErrorLine(String error) {
    return 'First error: $error';
  }

  @override
  String dlqSentAtLine(String sentAt) {
    return 'Sent: $sentAt';
  }

  @override
  String get companyConsoleTitle => 'Company console';

  @override
  String get consolePlacementsTitle => 'Placement per service';

  @override
  String get consoleSagasTitle => 'Unsettled sagas';

  @override
  String get consoleBillingTitle => 'Billing';

  @override
  String consoleServiceUnavailable(String service) {
    return '$service: no answer';
  }

  @override
  String consoleNoPlacement(String service) {
    return '$service: no data for this company';
  }

  @override
  String consolePlacementLine(
    String service,
    String region,
    String status,
    String shards,
  ) {
    return '$service: $region · $status · $shards';
  }

  @override
  String get consoleNoSagas => 'No unsettled sagas.';

  @override
  String consoleSagaLine(String service, String type, int step, int attempts) {
    return '$service · $type · step $step · $attempts attempts';
  }

  @override
  String consoleSagaError(String code) {
    return 'Last error: $code';
  }

  @override
  String get consoleUnknownStatus => 'Unknown';

  @override
  String get consoleBillingUnavailable => 'Billing did not answer';

  @override
  String get consoleNoSubscription => 'No subscription';

  @override
  String consoleBillingLine(String plan, String status, int count) {
    return 'Plan $plan · $status · $count open invoices';
  }

  @override
  String get tenantsPartial =>
      'Some companies did not answer: the list may be incomplete.';

  @override
  String get tenantsLoadMore => 'Load more';

  @override
  String get tenantsLoadMoreError => 'Could not load the next page. Try again.';

  @override
  String get companyMove => 'Move to another shard group';

  @override
  String get companyMoveTarget => 'Target shard group';

  @override
  String companyMoveTargetOption(String group, String region) {
    return '$group ($region)';
  }

  @override
  String get companyMoveNoTargets =>
      'There is no other shard group this company can move to.';

  @override
  String get companyMoveStarted =>
      'Move started. Follow it in the company\'s sagas.';

  @override
  String get companyClose => 'Close for good';

  @override
  String get companyCloseHelp =>
      'Every service erases the company and its members\' access. Invoices stay archived and legal records stay locked. This cannot be undone.';

  @override
  String get companyCloseStarted =>
      'Closing started. Follow it in the company\'s sagas.';

  @override
  String consoleCompanyLine(String slug, String region) {
    return '$slug · $region';
  }

  @override
  String get consoleCompanyUnavailable => 'identity: no answer';

  @override
  String get navJobs => 'Scheduled jobs';

  @override
  String get jobsTitle => 'Scheduled jobs';

  @override
  String get jobsSubtitle =>
      'The periodic work of every service, its latest runs and a manual run.';

  @override
  String get jobsEmpty => 'No services answered.';

  @override
  String jobsServiceUnavailable(String service) {
    return '$service: no answer';
  }

  @override
  String jobsServiceEmpty(String service) {
    return '$service: no jobs';
  }

  @override
  String jobsEveryMinutes(int minutes) {
    String _temp0 = intl.Intl.pluralLogic(
      minutes,
      locale: localeName,
      other: 'Every $minutes minutes',
      one: 'Every minute',
    );
    return '$_temp0';
  }

  @override
  String jobsCron(String expression) {
    return 'Cron: $expression (UTC)';
  }

  @override
  String get jobsNeverRan => 'No runs kept yet.';

  @override
  String jobsLastSucceeded(String at) {
    return 'Last run succeeded: $at';
  }

  @override
  String jobsLastFailed(String at) {
    return 'Last run failed: $at';
  }

  @override
  String get jobsSelectJob => 'Choose a job to see its runs.';

  @override
  String jobsRunsHeading(String job) {
    return 'Runs: $job';
  }

  @override
  String get jobsRunsEmpty => 'The job has no runs kept.';

  @override
  String get jobsRunSucceeded => 'Succeeded';

  @override
  String get jobsRunFailed => 'Failed';

  @override
  String get jobsRunManual => 'Manual';

  @override
  String get jobsRunScheduled => 'Scheduled';

  @override
  String jobsRunTimes(String startedAt, String finishedAt) {
    return 'Started $startedAt · finished $finishedAt';
  }

  @override
  String jobsRunFailedItems(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count items left for the next run',
      one: '1 item left for the next run',
    );
    return '$_temp0';
  }

  @override
  String jobsRunError(String error) {
    return 'Error: $error';
  }

  @override
  String get jobsRunNow => 'Run now';

  @override
  String get jobsRunStarted => 'The run started; reload to see it.';

  @override
  String get jobsRunAlreadyRunning =>
      'A run of the job is already in progress.';

  @override
  String get jobsRunUnknown => 'The service no longer has that job.';

  @override
  String get navLongJobs => 'Long jobs';

  @override
  String get longJobsTitle => 'Long jobs';

  @override
  String get longJobsSubtitle =>
      'The batches and reports each service runs for minutes or hours, with their progress, and their cancellation.';

  @override
  String get longJobsServicesLabel => 'Services';

  @override
  String get longJobsSelectService => 'Choose a service to see its long jobs.';

  @override
  String get longJobsEmpty => 'The service has no long jobs kept.';

  @override
  String longJobsHeading(String kind, String state) {
    return '$kind · $state';
  }

  @override
  String get longJobsQueued => 'Queued';

  @override
  String get longJobsRunning => 'Running';

  @override
  String get longJobsSucceeded => 'Succeeded';

  @override
  String get longJobsFailed => 'Failed';

  @override
  String get longJobsCancelledState => 'Cancelled';

  @override
  String longJobsKey(String key) {
    return 'Key: $key';
  }

  @override
  String longJobsDone(int done) {
    return '$done items done';
  }

  @override
  String longJobsProgress(int done, int total) {
    return '$done of $total items';
  }

  @override
  String longJobsQueuedAt(String at) {
    return 'Queued $at';
  }

  @override
  String longJobsTimes(String createdAt, String finishedAt) {
    return 'Queued $createdAt · finished $finishedAt';
  }

  @override
  String longJobsAttempts(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count attempts',
      one: '1 attempt',
    );
    return '$_temp0';
  }

  @override
  String get longJobsCancelRequested =>
      'Cancellation asked; the worker stops it at its next heartbeat.';

  @override
  String longJobsError(String error) {
    return 'Last error: $error';
  }

  @override
  String get longJobsCancel => 'Cancel';

  @override
  String get longJobsCancelled =>
      'The job was cancelled; a running one stops at its next heartbeat.';

  @override
  String get longJobsAlreadyFinished => 'The job had already finished.';

  @override
  String get navFlags => 'Feature flags';

  @override
  String get flagsTitle => 'Feature flags';

  @override
  String get flagsSubtitle =>
      'The rules of each service\'s flags, from its configuration or stored by an operator.';

  @override
  String get flagsServicesLabel => 'Services';

  @override
  String get flagsSelectService => 'Choose a service to see its flags.';

  @override
  String get flagsEditable => 'This service keeps its rules in its database.';

  @override
  String get flagsReadOnly =>
      'This service reads its rules from its configuration.';

  @override
  String get flagsEmpty => 'The service has no flag rules.';

  @override
  String get flagsNew => 'New rule';

  @override
  String get flagsEdit => 'Edit rule';

  @override
  String get flagsRemove => 'Remove rule';

  @override
  String get flagsSaved =>
      'The rule was stored; every instance applies it within a minute.';

  @override
  String get flagsRemoved => 'The stored rule was removed.';

  @override
  String get flagsNotFound => 'The flag had no stored rule.';

  @override
  String get flagsLimitReached =>
      'The service already keeps the most rules it can.';

  @override
  String get flagsOn => 'On';

  @override
  String get flagsOff => 'Off';

  @override
  String flagsRollout(int percent) {
    return 'Rollout: $percent%';
  }

  @override
  String get flagsStored => 'Stored by an operator';

  @override
  String get flagsConfigured => 'From the configuration';

  @override
  String flagsTenants(String values) {
    return 'Tenants: $values';
  }

  @override
  String flagsUsers(String values) {
    return 'Users: $values';
  }

  @override
  String flagsPlans(String values) {
    return 'Plans: $values';
  }

  @override
  String flagsGroups(String values) {
    return 'Groups: $values';
  }

  @override
  String flagsVariant(String variant) {
    return 'Variant: $variant';
  }

  @override
  String get flagsFieldName => 'Flag';

  @override
  String get flagsFieldEnabled => 'On';

  @override
  String get flagsFieldRollout => 'Rollout percentage';

  @override
  String get flagsFieldRolloutError => 'A whole number from 0 to 100.';

  @override
  String get flagsFieldVariant => 'Variant (optional)';

  @override
  String get flagsFieldTenants => 'Tenants, separated by commas';

  @override
  String get flagsFieldUsers => 'Users, separated by commas';

  @override
  String get flagsFieldPlans => 'Plans, separated by commas';

  @override
  String get flagsFieldGroups => 'Groups, separated by commas';

  @override
  String flagsRuleTitle(String flag, String state) {
    return '$flag · $state';
  }

  @override
  String flagsRuleDetail(String rollout, String source) {
    return '$rollout · $source';
  }

  @override
  String get navAgreements => 'Agreements';

  @override
  String get agreementsTitle => 'Agreements';

  @override
  String get agreementsSubtitle =>
      'Terms, consents and contracts people and tenants accept. A published version never changes.';

  @override
  String get agreementsEmpty => 'No agreement has been published.';

  @override
  String get agreementsNew => 'New agreement';

  @override
  String get agreementsNewVersion => 'Publish a version';

  @override
  String get agreementsPublish => 'Publish';

  @override
  String agreementsPublished(int version) {
    return 'Version $version was published.';
  }

  @override
  String agreementsCardTitle(String title, String key) {
    return '$title ($key)';
  }

  @override
  String agreementsCardDetail(String type, String subject, String method) {
    return '$type · accepted by $subject · $method';
  }

  @override
  String get agreementsBlocking => 'Blocking';

  @override
  String get agreementsOptional => 'Optional';

  @override
  String get agreementsRevocable => 'Can be withdrawn';

  @override
  String get agreementsMajor => 'major';

  @override
  String get agreementsMinor => 'minor';

  @override
  String agreementsVersion(
    int version,
    String language,
    String effective,
    String change,
    String audiences,
  ) {
    return 'v$version · $language · from $effective · $change · $audiences';
  }

  @override
  String get agreementsEveryone => 'The version is published for everyone.';

  @override
  String get agreementsFieldKey => 'Key';

  @override
  String get agreementsFieldTitle => 'Title';

  @override
  String get agreementsFieldType => 'Type';

  @override
  String get agreementsFieldSubject => 'Accepted by';

  @override
  String get agreementsFieldMethod => 'Acceptance method';

  @override
  String get agreementsFieldBlocking => 'Blocks the product until accepted';

  @override
  String get agreementsFieldRevocable => 'Can be withdrawn';

  @override
  String get agreementsFieldFile => 'Document id in files';

  @override
  String get agreementsFieldSha256 => 'SHA-256 of the document (base64)';

  @override
  String get agreementsFieldLanguage => 'Language';

  @override
  String get agreementsFieldEffective => 'Effective date (YYYY-MM-DD, UTC)';

  @override
  String get agreementsFieldEffectiveError => 'A date as YYYY-MM-DD.';

  @override
  String get agreementsFieldMajor => 'Major change: everyone accepts it again';

  @override
  String get agreementsFieldGrace => 'Grace days before it blocks';

  @override
  String agreementsFieldGraceError(int max) {
    return 'A whole number from 0 to $max.';
  }

  @override
  String get navReconciliation => 'Reconciliation';

  @override
  String get reconciliationTitle => 'Reconciliation';

  @override
  String get reconciliationSubtitle =>
      'The movements each service could not match with the statements from outside, until someone explains them.';

  @override
  String reconciliationService(String service, int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count open exceptions',
      one: '1 open exception',
      zero: 'no open exceptions',
    );
    return '$service: $_temp0';
  }

  @override
  String reconciliationUnavailable(String service) {
    return '$service did not answer.';
  }

  @override
  String get reconciliationEmpty => 'Everything matched.';

  @override
  String get reconciliationInternal => 'Own record';

  @override
  String get reconciliationExternal => 'Statement line';

  @override
  String reconciliationHeading(String side, String amount, String currency) {
    return '$side · $amount $currency';
  }

  @override
  String reconciliationMovement(String movementId) {
    return 'Movement $movementId';
  }

  @override
  String reconciliationReference(String reference) {
    return 'Reference $reference';
  }

  @override
  String reconciliationDates(String movementDate, String createdAt) {
    return 'On $movementDate · open since $createdAt';
  }

  @override
  String reconciliationRun(String run) {
    return 'Run $run';
  }

  @override
  String get reconciliationUnassigned => 'Nobody works it yet';

  @override
  String reconciliationOwner(String owner) {
    return 'Worked by $owner';
  }

  @override
  String get reconciliationAssign => 'Assign';

  @override
  String get reconciliationAssignHelp =>
      'The person who will find out what explains this movement.';

  @override
  String get reconciliationOwnerLabel => 'Owner';

  @override
  String get reconciliationAssigned => 'Exception assigned.';

  @override
  String get reconciliationResolve => 'Resolve';

  @override
  String get reconciliationResolveHelp =>
      'What explains the movement or how it was fixed. It stays with the exception.';

  @override
  String get reconciliationResolutionLabel => 'Resolution';

  @override
  String get reconciliationResolved => 'Exception resolved.';

  @override
  String get reconciliationNoLongerOpen => 'The exception was no longer open.';
}
