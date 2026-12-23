import 'package:shell_core/shell_core.dart';

/// Id of the microfrontend and first segment of its routes.
const MicrofrontendId backofficeId = MicrofrontendId('backoffice');

/// Menu label. The shell draws it before the microfrontend loads, so it
/// travels with the manifest instead of the deferred ARB files.
const MenuLabel backofficeMenuLabel = MenuLabel({
  'es': 'Administración',
  'en': 'Administration',
});

/// Locations of the backoffice screens, for the manifest and `context.go`.
abstract final class BackofficePaths {
  /// Overview, and parent of every other backoffice route.
  static const String root = '/backoffice';

  /// Segment of the tenant list, child of [root].
  static const String tenantsSegment = 'tenants';

  /// Segment of the saga list, child of [root].
  static const String sagasSegment = 'sagas';

  /// Segment of the dead-letter queues, child of [root].
  static const String dlqSegment = 'dlq';

  /// Segment of the scheduled jobs, child of [root].
  static const String jobsSegment = 'jobs';

  /// Segment of the long jobs, child of [root].
  static const String longJobsSegment = 'long-jobs';

  /// Segment of the feature flags, child of [root].
  static const String flagsSegment = 'flags';

  /// Segment of the agreements, child of [root].
  static const String agreementsSegment = 'agreements';

  /// Segment of the reconciliation exceptions, child of [root].
  static const String reconciliationSegment = 'reconciliation';

  /// Name of the service path parameter of a job.
  static const String serviceParam = 'service';

  /// Name of the job path parameter.
  static const String jobParam = 'job';

  /// Name of the id path parameter of a tenant or a saga.
  static const String idParam = 'id';

  /// Name of the queue path parameter.
  static const String queueParam = 'queue';

  /// Tenant list.
  static const String tenants = '$root/$tenantsSegment';

  /// Saga list.
  static const String sagas = '$root/$sagasSegment';

  /// Dead-letter queues.
  static const String dlq = '$root/$dlqSegment';

  /// Scheduled jobs of every service.
  static const String jobs = '$root/$jobsSegment';

  /// Long jobs of each service.
  static const String longJobs = '$root/$longJobsSegment';

  /// Feature flags of each service.
  static const String flags = '$root/$flagsSegment';

  /// Agreements and their versions.
  static const String agreements = '$root/$agreementsSegment';

  /// Open reconciliation exceptions of every service.
  static const String reconciliation = '$root/$reconciliationSegment';

  /// Detail of the tenant [id].
  static String tenant(String id) => '$tenants/${Uri.encodeComponent(id)}';

  /// Detail of the saga [id].
  static String saga(String id) => '$sagas/${Uri.encodeComponent(id)}';

  /// Messages of the dead-letter queue [queue].
  static String dlqQueue(String queue) => '$dlq/${Uri.encodeComponent(queue)}';

  /// Runs of the scheduled [job] of [service].
  static String job(String service, String job) =>
      '$jobs/${Uri.encodeComponent(service)}/${Uri.encodeComponent(job)}';

  /// Long jobs of [service].
  static String serviceLongJobs(String service) =>
      '$longJobs/${Uri.encodeComponent(service)}';

  /// Feature flag rules of [service].
  static String serviceFlags(String service) =>
      '$flags/${Uri.encodeComponent(service)}';
}
