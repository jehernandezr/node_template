import 'package:flutter_test/flutter_test.dart';
import 'package:mf_backoffice/src/data/api_scheduled_jobs_repository.dart';
import 'package:mf_backoffice/src/shared/enums/backoffice_enums.dart';
import 'package:test_utils/test_utils.dart';

final _run = {
  'runId': 'r-1',
  'job': 'files.sweep',
  'trigger': 'manual',
  'result': 'failed',
  'startedAt': '2026-01-09T10:00:00.000Z',
  'finishedAt': '2026-01-09T10:00:02.000Z',
  'failedItems': 2,
  'error': 'Error: boom',
};

void main() {
  late ScriptedTransport transport;
  late ApiScheduledJobsRepository repository;

  setUp(() {
    transport = ScriptedTransport();
    repository = ApiScheduledJobsRepository(
      client: ScriptedApi.client(transport),
    );
  });

  test('reads the jobs of every service with their schedule', () async {
    transport.json(200, {
      'services': [
        {
          'service': 'files',
          'available': true,
          'jobs': [
            {
              'name': 'files.sweep',
              'scheduleKind': 'interval',
              'everyMs': 3600000,
              'cron': null,
              'exclusive': true,
              'lastRun': _run,
            },
          ],
        },
        {'service': 'reports', 'available': false, 'jobs': <Object>[]},
      ],
    });

    final services = await repository.services();

    expect(transport.requests.single.uri.path, '/v1/jobs');
    expect(services.first.jobs.single.every, const Duration(hours: 1));
    expect(services.first.jobs.single.lastRun?.succeeded, isFalse);
    expect(services.last.available, isFalse);
  });

  test('reads the runs of a job by service and name', () async {
    transport.json(200, {
      'job': 'files.sweep',
      'runs': [_run],
    });

    final runs = await repository.runs('files', 'files.sweep');

    expect(
      transport.requests.single.uri.path,
      '/v1/jobs/files/files.sweep/runs',
    );
    expect(runs.single.trigger, JobRunTrigger.manual);
    expect(runs.single.failedItems, 2);
  });

  test('asks for a manual run with the reason', () async {
    transport.json(200, {'job': 'files.sweep', 'start': 'already_running'});

    final start = await repository.run('files', 'files.sweep', reason: 'why');

    expect(
      transport.requests.single.uri.path,
      '/v1/jobs/files/files.sweep/run',
    );
    expect(start, JobRunStart.alreadyRunning);
  });

  test('reads the long jobs of a service', () async {
    transport.json(200, {
      'jobs': [
        {
          'jobId': 'j-1',
          'kind': 'billing.monthly-statements',
          'key': '2026-01',
          'state': 'running',
          'done': 3,
          'total': 10,
          'attempts': 1,
          'cancelRequested': false,
          'lastError': null,
          'createdAt': '2026-01-09T10:00:00.000Z',
          'heartbeatAt': '2026-01-09T10:01:00.000Z',
          'finishedAt': null,
        },
      ],
    });

    final jobs = await repository.longJobs('billing');

    expect(transport.requests.single.uri.path, '/v1/jobs/billing/long');
    expect(jobs.single.state, LongJobProgressState.running);
    expect(jobs.single.total, 10);
    expect(jobs.single.isOpen, isTrue);
  });

  test('asks to cancel a long job with the reason', () async {
    transport.json(200, {'jobId': 'j-1', 'cancelled': false});

    final cancelled = await repository.cancelLongJob(
      'billing',
      'j-1',
      reason: 'why',
    );

    expect(
      transport.requests.single.uri.path,
      '/v1/jobs/billing/long/j-1/cancel',
    );
    expect(cancelled, isFalse);
  });
}
