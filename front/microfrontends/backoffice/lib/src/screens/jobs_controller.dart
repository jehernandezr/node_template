import 'package:flutter/foundation.dart';
import 'package:ui/ui.dart';

import '../data/scheduled_jobs_repository.dart';
import '../shared/enums/backoffice_enums.dart';
import '../shared/types/backoffice_types.dart';

/// State of the scheduled jobs: the jobs of every service and, when one is
/// selected, its runs.
final class JobsController extends ChangeNotifier {
  /// Controller over [repository], starting on [job] of [service] when both
  /// are given.
  JobsController(
    ScheduledJobsRepository repository, {
    String? service,
    String? job,
  }) : _repository = repository,
       _selection = service == null || job == null ? null : (service, job),
       _servicesLoader = AsyncLoader<List<ServiceJobs>>(repository.services),
       _runsLoader = service == null || job == null
           ? null
           : AsyncLoader<List<JobRun>>(() => repository.runs(service, job)),
       _runner = ActionRunner() {
    _servicesLoader.addListener(notifyListeners);
    _runsLoader?.addListener(notifyListeners);
    _runner.addListener(notifyListeners);
  }

  final ScheduledJobsRepository _repository;
  final (String, String)? _selection;
  final AsyncLoader<List<ServiceJobs>> _servicesLoader;
  final AsyncLoader<List<JobRun>>? _runsLoader;
  final ActionRunner _runner;

  /// Service of the selected job, or null when none is selected.
  String? get service => _selection?.$1;

  /// The selected job, or null when only the jobs are shown.
  String? get job => _selection?.$2;

  /// The jobs of every service.
  AsyncValue<List<ServiceJobs>> get services => _servicesLoader.value;

  /// Runs of [job]; null when there is no selected job.
  AsyncValue<List<JobRun>>? get runs => _runsLoader?.value;

  /// Whether a manual run request is in flight.
  bool get isBusy => _runner.isRunning;

  /// Loads the jobs and, when a job is selected, its runs.
  Future<void> start() => _loadAll();

  /// Reloads the jobs and the runs, keeping the current lists on screen.
  Future<void> reload() => _loadAll(keepCurrent: true);

  /// Reloads only the jobs; the retry of the job list.
  Future<void> reloadServices() => _servicesLoader.load();

  /// Reloads only the runs of [job]; the retry of the run list.
  Future<void> reloadRuns() => _runsLoader?.load() ?? Future<void>.value();

  /// Starts a manual run of [job] with the operator's [reason] and, when it
  /// started, reloads the lists. Returns [ActionSkipped] without a selection.
  Future<ActionResult<JobRunStart>> runNow(String reason) async {
    final selection = _selection;
    if (selection == null) return const ActionSkipped<JobRunStart>();
    final (service, job) = selection;
    final result = await _runner.run(
      () => _repository.run(service, job, reason: reason),
    );
    if (result case ActionSucceeded<JobRunStart>(value: JobRunStart.started)) {
      await reload();
    }
    return result;
  }

  Future<void> _loadAll({bool keepCurrent = false}) async {
    final runs = _runsLoader;
    await Future.wait([
      _servicesLoader.load(keepCurrent: keepCurrent),
      if (runs != null) runs.load(keepCurrent: keepCurrent),
    ]);
  }

  @override
  void dispose() {
    _servicesLoader.dispose();
    _runsLoader?.dispose();
    _runner.dispose();
    super.dispose();
  }
}
