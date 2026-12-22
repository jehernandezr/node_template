import 'package:shell_core/shell_core.dart';

import '../shared/enums/backoffice_enums.dart';
import '../shared/types/backoffice_types.dart';
import 'scheduled_jobs_repository.dart';

/// In-memory scheduled jobs of the demo services. A manual run finishes at
/// once and is kept first in the runs of its job; `reports` does not answer.
final class FakeScheduledJobsRepository implements ScheduledJobsRepository {
  /// Demo repository with the latency, failures and clock of [_behavior].
  FakeScheduledJobsRepository({required this._behavior});

  final DemoBehavior _behavior;
  final Map<String, List<JobRun>> _manualRuns = {};
  int _runCount = 0;

  static final DateTime _lastHour = DateTime.utc(2026, 1, 9, 10);

  static final Map<String, List<ScheduledJobSummary>> _jobs = {
    'identity': [
      ScheduledJobSummary(
        name: 'identity.erase-unclaimed-guests',
        every: null,
        cron: '0 3 * * *',
        lastRun: JobRun(
          runId: 'r-1',
          trigger: JobRunTrigger.schedule,
          succeeded: true,
          startedAt: _lastHour,
          finishedAt: _lastHour.add(const Duration(seconds: 4)),
          failedItems: 0,
          error: null,
        ),
      ),
    ],
    'files': [
      ScheduledJobSummary(
        name: 'files.expire-abandoned-uploads',
        every: const Duration(hours: 1),
        cron: null,
        lastRun: JobRun(
          runId: 'r-2',
          trigger: JobRunTrigger.schedule,
          succeeded: false,
          startedAt: _lastHour,
          finishedAt: _lastHour.add(const Duration(seconds: 2)),
          failedItems: 3,
          error: 'PeerUnavailableError: storage did not answer',
        ),
      ),
      const ScheduledJobSummary(
        name: 'files.report-storage-usage',
        every: Duration(hours: 1),
        cron: null,
        lastRun: null,
      ),
    ],
  };

  /// Whether the scope already released this repository.
  bool get isDisposed => _behavior.isDisposed;

  @override
  void dispose() => _behavior.dispose();

  @override
  Future<List<ServiceJobs>> services() => _behavior.respond(
    () => [
      for (final MapEntry(key: service, value: jobs) in _jobs.entries)
        ServiceJobs(
          service: service,
          available: true,
          jobs: [for (final job in jobs) _withManualRuns(service, job)],
        ),
      const ServiceJobs(service: 'reports', available: false, jobs: []),
    ],
    operation: BackofficeOperation.listScheduledJobs,
  );

  @override
  Future<List<JobRun>> runs(String service, String job) => _behavior.respond(
    () => [
      ...?_manualRuns[_key(service, job)],
      for (final known in _jobs[service] ?? const <ScheduledJobSummary>[])
        if (known.name == job && known.lastRun != null) known.lastRun!,
    ],
    operation: BackofficeOperation.listJobRuns,
  );

  @override
  Future<JobRunStart> run(
    String service,
    String job, {
    required String reason,
  }) => _behavior.respond(() {
    final known = (_jobs[service] ?? const <ScheduledJobSummary>[]).any(
      (candidate) => candidate.name == job,
    );
    if (!known) return JobRunStart.unknownJob;
    final now = _behavior.now();
    _runCount += 1;
    _manualRuns
        .putIfAbsent(_key(service, job), () => [])
        .insert(
          0,
          JobRun(
            runId: 'manual-$_runCount',
            trigger: JobRunTrigger.manual,
            succeeded: true,
            startedAt: now,
            finishedAt: now,
            failedItems: 0,
            error: null,
          ),
        );
    return JobRunStart.started;
  }, operation: BackofficeOperation.runJob);

  ScheduledJobSummary _withManualRuns(String service, ScheduledJobSummary job) {
    final latest = _manualRuns[_key(service, job.name)]?.first;
    return latest == null
        ? job
        : ScheduledJobSummary(
            name: job.name,
            every: job.every,
            cron: job.cron,
            lastRun: latest,
          );
  }

  static String _key(String service, String job) => '$service/$job';
}
