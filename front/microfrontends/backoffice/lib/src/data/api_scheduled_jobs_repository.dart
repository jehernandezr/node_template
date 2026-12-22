import 'package:api/api.dart';
import 'package:contracts/contracts.dart' as api;

import '../shared/enums/backoffice_enums.dart';
import '../shared/types/backoffice_types.dart';
import 'scheduled_jobs_repository.dart';

/// [ScheduledJobsRepository] over the backoffice API, with the generated
/// [api.BackofficeApiRoutes] and an [ApiClient] that carries the backoffice
/// token. Problems reach the caller as [api.ApiErrorException].
final class ApiScheduledJobsRepository implements ScheduledJobsRepository {
  /// Repository over the backoffice API through [_client].
  ApiScheduledJobsRepository({required this._client});

  final ApiClient _client;

  @override
  Future<List<ServiceJobs>> services() async {
    final overview = await _client.send(
      api.BackofficeApiRoutes.listScheduledJobs,
      const api.Empty(),
    );
    return [
      for (final service in overview.services)
        ServiceJobs(
          service: service.service,
          available: service.available,
          jobs: [for (final job in service.jobs) _job(job)],
        ),
    ];
  }

  @override
  Future<List<JobRun>> runs(String service, String job) async {
    final result = await _client.send(
      api.BackofficeApiRoutes.listScheduledJobRuns,
      api.ServiceJobRequest(service: service, job: job),
    );
    return [for (final run in result.runs) _run(run)];
  }

  @override
  Future<JobRunStart> run(
    String service,
    String job, {
    required String reason,
  }) async {
    final result = await _client.send(
      api.BackofficeApiRoutes.runScheduledJob,
      api.RunServiceJobRequest(service: service, job: job, reason: reason),
    );
    return switch (api.ScheduledJobRunStart.tryParse(result.start)) {
      api.ScheduledJobRunStart.started => JobRunStart.started,
      api.ScheduledJobRunStart.alreadyRunning => JobRunStart.alreadyRunning,
      api.ScheduledJobRunStart.unknownJob || null => JobRunStart.unknownJob,
    };
  }

  static ScheduledJobSummary _job(api.ScheduledJob job) {
    final everyMs = job.everyMs;
    final lastRun = job.lastRun;
    return ScheduledJobSummary(
      name: job.name,
      every: everyMs == null ? null : Duration(milliseconds: everyMs),
      cron: job.cron,
      lastRun: lastRun == null ? null : _run(lastRun),
    );
  }

  static JobRun _run(api.ScheduledJobRun run) => JobRun(
    runId: run.runId,
    trigger: run.trigger == api.ScheduledJobTrigger.manual.wireCode
        ? JobRunTrigger.manual
        : JobRunTrigger.schedule,
    succeeded: run.result == api.ScheduledJobRunResult.succeeded.wireCode,
    startedAt: run.startedAt,
    finishedAt: run.finishedAt,
    failedItems: run.failedItems,
    error: run.error,
  );

  @override
  void dispose() {}
}
