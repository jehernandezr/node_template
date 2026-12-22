import 'package:shell_core/shell_core.dart';

import '../shared/enums/backoffice_enums.dart';
import '../shared/types/backoffice_types.dart';
import 'scheduled_jobs_repository.dart';

/// In-memory scheduled and long jobs of the demo services. A manual run
/// finishes at once and is kept first in the runs of its job; `reports` does
/// not answer. `billing` runs a statement batch and keeps a finished export;
/// a cancellation ends an open job at once.
final class FakeScheduledJobsRepository implements ScheduledJobsRepository {
  /// Demo repository with the latency, failures and clock of [_behavior].
  FakeScheduledJobsRepository({required this._behavior});

  final DemoBehavior _behavior;
  final Map<String, List<JobRun>> _manualRuns = {};
  int _runCount = 0;

  late final Map<String, List<LongJobSummary>> _longJobs = {
    'billing': [
      LongJobSummary(
        jobId: 'long-2',
        kind: 'billing.monthly-statements',
        key: '2026-01',
        state: LongJobProgressState.running,
        done: 420,
        total: 1000,
        attempts: 1,
        cancelRequested: false,
        lastError: null,
        createdAt: _lastHour,
        finishedAt: null,
      ),
      LongJobSummary(
        jobId: 'long-1',
        kind: 'billing.usage-export',
        key: null,
        state: LongJobProgressState.succeeded,
        done: 12,
        total: 12,
        attempts: 2,
        cancelRequested: false,
        lastError: 'PeerUnavailableError: storage did not answer',
        createdAt: _lastHour.subtract(const Duration(hours: 1)),
        finishedAt: _lastHour.subtract(const Duration(minutes: 40)),
      ),
    ],
  };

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

  @override
  Future<List<LongJobSummary>> longJobs(String service) => _behavior.respond(
    () => List.of(_longJobs[service] ?? const <LongJobSummary>[]),
    operation: BackofficeOperation.listLongJobs,
  );

  @override
  Future<bool> cancelLongJob(
    String service,
    String jobId, {
    required String reason,
  }) => _behavior.respond(() {
    final jobs = _longJobs[service] ?? const <LongJobSummary>[];
    final index = jobs.indexWhere((job) => job.jobId == jobId && job.isOpen);
    if (index < 0) return false;
    final job = jobs[index];
    jobs[index] = LongJobSummary(
      jobId: job.jobId,
      kind: job.kind,
      key: job.key,
      state: LongJobProgressState.cancelled,
      done: job.done,
      total: job.total,
      attempts: job.attempts,
      cancelRequested: false,
      lastError: job.lastError,
      createdAt: job.createdAt,
      finishedAt: _behavior.now(),
    );
    return true;
  }, operation: BackofficeOperation.cancelLongJob);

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
