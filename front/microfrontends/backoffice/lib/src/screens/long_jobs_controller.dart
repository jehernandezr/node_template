import 'package:flutter/foundation.dart';
import 'package:ui/ui.dart';

import '../data/scheduled_jobs_repository.dart';
import '../shared/types/backoffice_types.dart';

/// State of the long jobs of the selected service.
final class LongJobsController extends ChangeNotifier {
  /// Controller over [repository], showing the long jobs of [service] when
  /// given.
  LongJobsController(ScheduledJobsRepository repository, {this.service})
    : _repository = repository,
      _loader = service == null
          ? null
          : AsyncLoader<List<LongJobSummary>>(
              () => repository.longJobs(service),
            ),
      _runner = ActionRunner() {
    _loader?.addListener(notifyListeners);
    _runner.addListener(notifyListeners);
  }

  final ScheduledJobsRepository _repository;
  final AsyncLoader<List<LongJobSummary>>? _loader;
  final ActionRunner _runner;

  /// The selected service, or null when none is selected.
  final String? service;

  /// Long jobs of [service], newest first; null when no service is selected.
  AsyncValue<List<LongJobSummary>>? get jobs => _loader?.value;

  /// Whether a cancellation is in flight.
  bool get isBusy => _runner.isRunning;

  /// Loads the long jobs of [service].
  Future<void> start() => _loader?.load() ?? Future<void>.value();

  /// Reloads the long jobs, keeping the current list on screen.
  Future<void> reload() =>
      _loader?.load(keepCurrent: true) ?? Future<void>.value();

  /// Cancels [jobId] with the operator's [reason] and reloads the list. The
  /// value is false when the job had already finished. Returns
  /// [ActionSkipped] without a selected service.
  Future<ActionResult<bool>> cancel(String jobId, String reason) async {
    final selected = service;
    if (selected == null) return const ActionSkipped<bool>();
    final result = await _runner.run(
      () => _repository.cancelLongJob(selected, jobId, reason: reason),
    );
    if (result is ActionSucceeded<bool>) await reload();
    return result;
  }

  @override
  void dispose() {
    _loader?.dispose();
    _runner.dispose();
    super.dispose();
  }
}
