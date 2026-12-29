import 'package:flutter/foundation.dart';
import 'package:ui/ui.dart';

import '../data/sagas_repository.dart';
import '../shared/enums/backoffice_enums.dart';
import '../shared/types/backoffice_types.dart';

/// State of the saga detail: the saga with its steps and the manual actions.
final class SagaDetailController extends ChangeNotifier {
  /// Creates the controller for the saga [sagaId]. Nothing loads until
  /// [start].
  SagaDetailController(this._repository, {required this._sagaId}) {
    _loader = AsyncLoader<Saga?>(() => _repository.saga(_sagaId));
    _runner = ActionRunner();
    _loader.addListener(notifyListeners);
    _runner.addListener(notifyListeners);
  }

  final SagasRepository _repository;
  final String _sagaId;
  late final AsyncLoader<Saga?> _loader;
  late final ActionRunner _runner;

  /// The saga, null inside when it does not exist.
  AsyncValue<Saga?> get detail => _loader.value;

  /// Whether a manual action is running.
  bool get isBusy => _runner.isRunning;

  /// Loads the saga; also the retry.
  Future<void> start() => _loader.load();

  /// Applies [action] with [reason] to [saga] and, on success, reloads
  /// keeping the data on screen. Returns what the action gave.
  Future<ActionResult<void>> apply(
    Saga saga,
    SagaManualAction action,
    String reason,
  ) async {
    final result = await _runner.run(
      () => _repository.applySagaAction(
        saga: saga,
        action: action,
        reason: reason,
      ),
    );
    if (result is ActionSucceeded<void>) {
      await _loader.load(keepCurrent: true);
    }
    return result;
  }

  @override
  void dispose() {
    _loader.dispose();
    _runner.dispose();
    super.dispose();
  }
}
