import 'package:flutter/foundation.dart';
import 'package:ui/ui.dart';

import '../data/reconciliation_repository.dart';
import '../shared/types/backoffice_types.dart';

/// State of the reconciliation screen: the open exceptions of every service,
/// their assignment and their resolution.
final class ReconciliationController extends ChangeNotifier {
  /// Controller over [repository].
  ReconciliationController(ReconciliationRepository repository)
    : _repository = repository,
      _loader = AsyncLoader<List<ServiceReconciliationSummary>>(
        repository.exceptions,
      ),
      _runner = ActionRunner() {
    _loader.addListener(notifyListeners);
    _runner.addListener(notifyListeners);
  }

  final ReconciliationRepository _repository;
  final AsyncLoader<List<ServiceReconciliationSummary>> _loader;
  final ActionRunner _runner;

  /// The open exceptions of every service that reconciles.
  AsyncValue<List<ServiceReconciliationSummary>> get services => _loader.value;

  /// Whether an assignment or a resolution is in flight.
  bool get isBusy => _runner.isRunning;

  /// Loads the exceptions.
  Future<void> start() => _loader.load();

  /// Reloads the exceptions, keeping the current list on screen.
  Future<void> reload() => _loader.load(keepCurrent: true);

  /// Gives [exceptionId] of [service] to [ownerId] and reloads the list. The
  /// value is false when the exception was no longer open.
  Future<ActionResult<bool>> assign(
    String service,
    String exceptionId,
    String ownerId,
  ) => _change(() => _repository.assign(service, exceptionId, ownerId));

  /// Resolves [exceptionId] of [service] with [resolution] and reloads the
  /// list. The value is false when the exception was no longer open.
  Future<ActionResult<bool>> resolve(
    String service,
    String exceptionId,
    String resolution,
  ) => _change(() => _repository.resolve(service, exceptionId, resolution));

  Future<ActionResult<bool>> _change(Future<bool> Function() action) async {
    final result = await _runner.run(action);
    if (result is ActionSucceeded<bool>) await reload();
    return result;
  }

  @override
  void dispose() {
    _loader.dispose();
    _runner.dispose();
    super.dispose();
  }
}
