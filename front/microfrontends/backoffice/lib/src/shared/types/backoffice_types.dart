/// Models read by the backoffice screens. They mirror the read models of the
/// internal API; the screens never see the transport format.
library;

import '../enums/backoffice_enums.dart';

/// A tenant (organization) as seen by platform operators.
class Tenant {
  /// Tenant as the backoffice sees it.
  const Tenant({
    required this.id,
    required this.name,
    required this.region,
    required this.status,
    required this.plan,
    required this.shardGroup,
    required this.usersCount,
  });

  /// Id of the tenant.
  final String id;

  /// Name of the tenant.
  final String name;

  /// Region of its data.
  final TenantRegion region;

  /// Lifecycle status.
  final TenantStatus status;

  /// Plan it is subscribed to.
  final String plan;

  /// Shard group it lives in.
  final String shardGroup;

  /// Number of members.
  final int usersCount;

  /// The same tenant in [status], after an operator changed it.
  Tenant withStatus(TenantStatus status) => Tenant(
    id: id,
    name: name,
    region: region,
    status: status,
    plan: plan,
    shardGroup: shardGroup,
    usersCount: usersCount,
  );
}

/// A shard group a company can move to, and its region.
final class CompanyMoveTarget {
  /// Target [group] in [region].
  const CompanyMoveTarget({required this.group, required this.region});

  /// Shard group name.
  final String group;

  /// Region code of the group.
  final String region;
}

/// One audited action. Used for tenants and for manual saga actions.
class AuditEntry {
  /// Entry of an audit log.
  const AuditEntry({
    required this.occurredAt,
    required this.actor,
    required this.action,
    required this.entity,
    required this.traceId,
    this.detail,
  });

  /// When it happened.
  final DateTime occurredAt;

  /// Who did it.
  final String actor;

  /// What was done.
  final String action;

  /// What it was done to.
  final String entity;

  /// Trace of the request.
  final String traceId;

  /// Free text, for example the reason given for a manual saga action.
  final String? detail;
}

/// One line of a saga's step log.
class SagaStep {
  /// Step of a saga with its result.
  const SagaStep({
    required this.order,
    required this.operation,
    required this.direction,
    required this.status,
    this.errorCode,
  });

  /// Position of the step.
  final int order;

  /// Operation the step calls.
  final String operation;

  /// Forward or compensation.
  final SagaDirection direction;

  /// Result of the step.
  final SagaStepStatus status;

  /// Error code of a failed step, if any.
  final String? errorCode;
}

/// A saga instance with its step log.
class Saga {
  /// Saga as the backoffice sees it.
  const Saga({
    required this.id,
    required this.type,
    required this.status,
    required this.tenantId,
    required this.traceId,
    required this.steps,
    required this.updatedAt,
  });

  /// Id of the saga.
  final String id;

  /// Type of the saga.
  final String type;

  /// Status of the saga.
  final SagaStatus status;

  /// Tenant it works on.
  final String tenantId;

  /// Trace of the saga.
  final String traceId;

  /// Steps run so far.
  final List<SagaStep> steps;

  /// When it last changed.
  final DateTime updatedAt;

  /// Operation of the last logged step, or null when no step ran yet.
  String? get currentOperation => steps.isEmpty ? null : steps.last.operation;

  /// True for the states that raise an alert and need a person.
  bool get needsIntervention =>
      status == SagaStatus.requiresIntervention ||
      status == SagaStatus.compensationFailed;

  /// Copies the saga with another [status] or [updatedAt].
  Saga copyWith({SagaStatus? status, DateTime? updatedAt}) => Saga(
    id: id,
    type: type,
    status: status ?? this.status,
    tenantId: tenantId,
    traceId: traceId,
    steps: steps,
    updatedAt: updatedAt ?? this.updatedAt,
  );
}

/// A dead-letter queue and how many messages it holds.
class DeadLetterQueue {
  /// Dead-letter queue with its message count.
  const DeadLetterQueue({required this.name, required this.messageCount});

  /// Name of the queue.
  final String name;

  /// Messages waiting in it.
  final int messageCount;
}

/// A message held in a dead-letter queue.
class DeadLetterMessage {
  /// Message in a dead-letter queue.
  const DeadLetterMessage({
    required this.id,
    required this.type,
    required this.firstError,
    required this.receiveCount,
    required this.sentAt,
  });

  /// Id of the message.
  final String id;

  /// Type of the message.
  final String type;

  /// First error it failed with.
  final String firstError;

  /// How many times it was received.
  final int receiveCount;

  /// When it was sent.
  final DateTime sentAt;
}

/// Counts for the overview page.
class BackofficeOverview {
  /// Counts of the backoffice overview.
  const BackofficeOverview({
    required this.tenantCount,
    required this.sagasNeedingIntervention,
    required this.deadLetterMessages,
  });

  /// Number of tenants.
  final int tenantCount;

  /// Sagas that need a person.
  final int sagasNeedingIntervention;

  /// Messages in dead-letter queues.
  final int deadLetterMessages;
}

/// A saga with its audit log, loaded together by the detail screen.
final class SagaWithAudit {
  /// Saga with its audit log.
  const SagaWithAudit({required this.saga, required this.audit});

  /// Null when the saga does not exist.
  final Saga? saga;

  /// Audit entries of the saga.
  final List<AuditEntry> audit;
}

/// A tenant with its audit log, loaded together by the detail screen.
final class TenantWithAudit {
  /// Tenant with its audit log.
  const TenantWithAudit({required this.tenant, required this.audit});

  /// Null when the tenant does not exist.
  final Tenant? tenant;

  /// Audit entries of the tenant.
  final List<AuditEntry> audit;
}

/// Where one service keeps the data of a company.
final class ServicePlacement {
  /// Placement reported by [service].
  const ServicePlacement({
    required this.service,
    required this.available,
    this.region,
    this.status,
    this.shards = const [],
  });

  /// Service that answered.
  final String service;

  /// False when the service did not answer in time.
  final bool available;

  /// Region of the data, or null when the service holds none for the company.
  final String? region;

  /// Placement status as the service reports it, such as `active` or `moving`.
  final String? status;

  /// Logical shards, with the instance after `@` when the service pins one.
  final List<String> shards;
}

/// A saga of a company that has not settled yet.
final class CompanySaga {
  /// Unsettled saga as one service reports it.
  const CompanySaga({
    required this.id,
    required this.type,
    required this.status,
    required this.direction,
    required this.currentStep,
    required this.attempts,
    required this.updatedAt,
    this.lastErrorCode,
  });

  /// Id of the saga.
  final String id;

  /// Saga type, such as `tenant-move`.
  final String type;

  /// Status, or null when this client does not know the code.
  final SagaStatus? status;

  /// Direction, or null when this client does not know the code.
  final SagaDirection? direction;

  /// Index of the step it is on.
  final int currentStep;

  /// Attempts of the current step.
  final int attempts;

  /// Code of the last failure, if any.
  final String? lastErrorCode;

  /// Last change.
  final DateTime updatedAt;

  /// The same saga in [status].
  CompanySaga withStatus(SagaStatus status) => CompanySaga(
    id: id,
    type: type,
    status: status,
    direction: direction,
    currentStep: currentStep,
    attempts: attempts,
    lastErrorCode: lastErrorCode,
    updatedAt: updatedAt,
  );
}

/// Unsettled sagas of a company in one service.
final class ServiceSagas {
  /// Sagas reported by [service].
  const ServiceSagas({
    required this.service,
    required this.available,
    this.sagas = const [],
  });

  /// Service that answered.
  final String service;

  /// False when the service did not answer in time.
  final bool available;

  /// Unsettled sagas, most recent first.
  final List<CompanySaga> sagas;
}

/// Billing of a company as the console shows it.
final class CompanyBillingPanel {
  /// Billing panel; [planName] is null when the company has no subscription.
  const CompanyBillingPanel({
    required this.available,
    this.planName,
    this.subscriptionStatus,
    this.openInvoices = 0,
  });

  /// False when billing did not answer in time.
  final bool available;

  /// Name of the current plan.
  final String? planName;

  /// Subscription status as billing reports it.
  final String? subscriptionStatus;

  /// Invoices not paid yet.
  final int openInvoices;
}

/// The company itself as identity holds it, seen by every platform role.
final class CompanyProfilePanel {
  /// Profile panel; the fields are null when identity did not answer.
  const CompanyProfilePanel({
    required this.available,
    this.name,
    this.slug,
    this.region,
    this.status,
  });

  /// False when identity did not answer in time.
  final bool available;

  /// Name of the company.
  final String? name;

  /// Unique slug of the company.
  final String? slug;

  /// Region code where the company lives.
  final String? region;

  /// Lifecycle, or null when this client does not know the code.
  final TenantStatus? status;
}

/// Company console: each panel is null when the operator's role cannot see it.
final class CompanyConsole {
  /// Console of the company [tenantId].
  const CompanyConsole({
    required this.tenantId,
    this.company,
    this.placements,
    this.sagas,
    this.billing,
  });

  /// Id of the company.
  final String tenantId;

  /// The company itself.
  final CompanyProfilePanel? company;

  /// Placement per service.
  final List<ServicePlacement>? placements;

  /// Unsettled sagas per service.
  final List<ServiceSagas>? sagas;

  /// Billing summary.
  final CompanyBillingPanel? billing;
}

/// One company in the list of companies of the region.
class CompanySummary {
  /// Company as the company list shows it.
  const CompanySummary({
    required this.id,
    required this.slug,
    required this.name,
    required this.region,
    required this.status,
    required this.createdAt,
  });

  /// Id of the company, which is its tenant id.
  final String id;

  /// Readable identifier, unique across the platform.
  final String slug;

  /// Name of the company.
  final String name;

  /// Region code where its data lives, for example `eu-west-1`.
  final String region;

  /// Lifecycle status.
  final TenantStatus status;

  /// When it was created.
  final DateTime createdAt;
}

/// One page of the company list.
class CompanyPage {
  /// Page of companies ordered by slug.
  const CompanyPage({
    required this.items,
    required this.nextCursor,
    required this.partial,
  });

  /// Companies of the page.
  final List<CompanySummary> items;

  /// Cursor of the next page, or null on the last one.
  final String? nextCursor;

  /// Whether a shard did not answer and its companies are missing.
  final bool partial;
}

/// A finished run of a scheduled job.
final class JobRun {
  /// Run [runId] started by [trigger].
  const JobRun({
    required this.runId,
    required this.trigger,
    required this.succeeded,
    required this.startedAt,
    required this.finishedAt,
    required this.failedItems,
    required this.error,
  });

  /// Id of the run.
  final String runId;

  /// What started it.
  final JobRunTrigger trigger;

  /// Whether it ended without error.
  final bool succeeded;

  /// When it started.
  final DateTime startedAt;

  /// When it ended.
  final DateTime finishedAt;

  /// Items it left for the next run.
  final int failedItems;

  /// Error of a failed run, null when it succeeded.
  final String? error;
}

/// A scheduled job of a service with its schedule and latest run.
final class ScheduledJobSummary {
  /// Job [name], planned every [every] or by [cron].
  const ScheduledJobSummary({
    required this.name,
    required this.every,
    required this.cron,
    required this.lastRun,
  });

  /// Name of the job.
  final String name;

  /// Time between runs of an interval job, null for a cron job.
  final Duration? every;

  /// UTC cron expression of a cron job, null for an interval job.
  final String? cron;

  /// Its latest kept run, null when it has none.
  final JobRun? lastRun;
}

/// The scheduled jobs of one service, empty when it did not answer.
final class ServiceJobs {
  /// Jobs of [service].
  const ServiceJobs({
    required this.service,
    required this.available,
    required this.jobs,
  });

  /// Name of the service.
  final String service;

  /// Whether it answered.
  final bool available;

  /// Its jobs, by name.
  final List<ScheduledJobSummary> jobs;
}

/// A long job of a service with its state and progress, without its
/// payload.
final class LongJobSummary {
  /// Job [jobId] of [kind] in [state].
  const LongJobSummary({
    required this.jobId,
    required this.kind,
    required this.key,
    required this.state,
    required this.done,
    required this.total,
    required this.attempts,
    required this.cancelRequested,
    required this.lastError,
    required this.createdAt,
    required this.finishedAt,
  });

  /// Id of the job.
  final String jobId;

  /// Kind of work, which names its handler.
  final String kind;

  /// Business key that makes starting it idempotent, null without one.
  final String? key;

  /// Where it is in its life.
  final LongJobProgressState state;

  /// Items done so far.
  final int done;

  /// Items in all, null until the handler counts them.
  final int? total;

  /// Attempts started so far.
  final int attempts;

  /// Whether a cancellation waits for its worker's next heartbeat.
  final bool cancelRequested;

  /// Why the latest attempt failed, null when none did.
  final String? lastError;

  /// When it was queued.
  final DateTime createdAt;

  /// When it ended, null while it is open.
  final DateTime? finishedAt;

  /// Whether it can still be cancelled.
  bool get isOpen =>
      state == LongJobProgressState.queued ||
      state == LongJobProgressState.running;
}

/// The rule of a feature flag of a service.
final class FlagRuleView {
  /// Rule of [flag].
  const FlagRuleView({
    required this.flag,
    required this.enabled,
    required this.rolloutPercent,
    this.users = const [],
    this.tenants = const [],
    this.plans = const [],
    this.groups = const [],
    this.variant,
    this.stored = true,
  });

  /// Name of the flag.
  final String flag;

  /// Off turns the flag off for everyone.
  final bool enabled;

  /// Percentage of users, from 0 to 100, who get it without being named.
  final int rolloutPercent;

  /// Users it names.
  final List<String> users;

  /// Tenants it names.
  final List<String> tenants;

  /// Plans it names.
  final List<String> plans;

  /// Groups it names.
  final List<String> groups;

  /// Value of the flag while it applies, null for an on or off flag.
  final String? variant;

  /// Whether an operator stored it; false for a rule of the configuration.
  final bool stored;
}

/// The feature flag rules of one service.
final class ServiceFlags {
  /// Rules of [service].
  const ServiceFlags({
    required this.service,
    required this.editable,
    required this.flags,
  });

  /// Name of the service.
  final String service;

  /// Whether an operator can store and remove its rules.
  final bool editable;

  /// Its rules, by flag.
  final List<FlagRuleView> flags;
}

/// A published version of an agreement.
final class AgreementVersionSummary {
  /// Version [version] of an agreement.
  const AgreementVersionSummary({
    required this.version,
    required this.language,
    required this.effectiveAt,
    required this.major,
    required this.graceDays,
    required this.audiences,
    required this.fileId,
    required this.sha256,
  });

  /// Number of the version, from 1.
  final int version;

  /// Language of its document.
  final String language;

  /// When it applies.
  final DateTime effectiveAt;

  /// Whether people must accept it again.
  final bool major;

  /// Days a major change waits before it blocks.
  final int graceDays;

  /// Who it is for: `everyone`, or the kind and its value (`role:admin`).
  final List<String> audiences;

  /// The document in files.
  final String fileId;

  /// Hash of the document.
  final String sha256;
}

/// An agreement with its versions, oldest first. Its type, subject and
/// method are the contract's wire codes.
final class AgreementSummary {
  /// Agreement [key].
  const AgreementSummary({
    required this.agreementId,
    required this.key,
    required this.title,
    required this.type,
    required this.subject,
    required this.blocking,
    required this.revocable,
    required this.method,
    required this.versions,
  });

  /// Its identifier.
  final String agreementId;

  /// Stable key, such as `terms`.
  final String key;

  /// Title people see.
  final String title;

  /// Kind of document, such as `terms_of_service`.
  final String type;

  /// Who accepts it: `user` or `tenant`.
  final String subject;

  /// Whether a pending acceptance blocks the product.
  final bool blocking;

  /// Whether an acceptance can be withdrawn.
  final bool revocable;

  /// How it is accepted, such as `click`.
  final String method;

  /// Its versions, oldest first.
  final List<AgreementVersionSummary> versions;
}

/// A version to publish for everyone, with the agreement it belongs to. The
/// first version of a key creates the agreement.
final class AgreementDraft {
  /// Draft of a version of [key].
  const AgreementDraft({
    required this.key,
    required this.title,
    required this.type,
    required this.subject,
    required this.blocking,
    required this.revocable,
    required this.method,
    required this.fileId,
    required this.sha256,
    required this.language,
    required this.effectiveAt,
    required this.major,
    required this.graceDays,
  });

  /// Stable key of the agreement.
  final String key;

  /// Title people see.
  final String title;

  /// Kind of document, a wire code.
  final String type;

  /// Who accepts it, a wire code.
  final String subject;

  /// Whether a pending acceptance blocks the product.
  final bool blocking;

  /// Whether an acceptance can be withdrawn.
  final bool revocable;

  /// How it is accepted, a wire code.
  final String method;

  /// The document, already stored in files.
  final String fileId;

  /// Base64 SHA-256 of the document.
  final String sha256;

  /// Language of the document.
  final String language;

  /// When the version applies.
  final DateTime effectiveAt;

  /// Whether people must accept it again.
  final bool major;

  /// Days a major change waits before it blocks.
  final int graceDays;
}

/// An open reconciliation exception: a movement a run left unmatched, with
/// the person who works it.
final class ReconciliationExceptionSummary {
  /// Exception [exceptionId] of [run] for [movementId].
  const ReconciliationExceptionSummary({
    required this.exceptionId,
    required this.run,
    required this.side,
    required this.movementId,
    required this.amount,
    required this.currency,
    required this.movementDate,
    required this.reference,
    required this.ownerId,
    required this.createdAt,
  });

  /// Id of the exception.
  final String exceptionId;

  /// Name of the run that opened it.
  final String run;

  /// Side the movement comes from.
  final ReconciliationSideKind side;

  /// Id of the movement on its side, such as an invoice or a settlement line.
  final String movementId;

  /// Signed decimal amount, as the service sends it.
  final String amount;

  /// ISO 4217 code of [amount].
  final String currency;

  /// When the movement happened.
  final DateTime movementDate;

  /// Reference the movement carries, null without one.
  final String? reference;

  /// Person who works it, null while nobody does.
  final String? ownerId;

  /// When the run opened it.
  final DateTime createdAt;
}

/// The open reconciliation exceptions of one service.
final class ServiceReconciliationSummary {
  /// Exceptions of [service]; [available] is false when it did not answer.
  const ServiceReconciliationSummary({
    required this.service,
    required this.available,
    required this.exceptions,
  });

  /// Name of the service.
  final String service;

  /// Whether the service answered.
  final bool available;

  /// Its open exceptions, oldest first.
  final List<ReconciliationExceptionSummary> exceptions;
}
