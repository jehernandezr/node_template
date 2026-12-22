import 'package:flutter/foundation.dart';
import 'package:ui/ui.dart';

import '../data/agreements_repository.dart';
import '../shared/types/backoffice_types.dart';

/// State of the agreements screen: the list and the publishing of a version.
final class AgreementsController extends ChangeNotifier {
  /// Controller over [repository].
  AgreementsController(AgreementsRepository repository)
    : _repository = repository,
      _loader = AsyncLoader<List<AgreementSummary>>(repository.list),
      _runner = ActionRunner() {
    _loader.addListener(notifyListeners);
    _runner.addListener(notifyListeners);
  }

  final AgreementsRepository _repository;
  final AsyncLoader<List<AgreementSummary>> _loader;
  final ActionRunner _runner;

  /// Every agreement with its versions.
  AsyncValue<List<AgreementSummary>> get agreements => _loader.value;

  /// Whether a publication is in flight.
  bool get isBusy => _runner.isRunning;

  /// Loads the agreements.
  Future<void> start() => _loader.load();

  /// Reloads the agreements, keeping the current list on screen.
  Future<void> reload() => _loader.load(keepCurrent: true);

  /// Publishes [draft] and reloads the list when it succeeds.
  Future<ActionResult<AgreementVersionSummary>> publish(
    AgreementDraft draft,
  ) async {
    final result = await _runner.run(() => _repository.publish(draft));
    if (result is ActionSucceeded<AgreementVersionSummary>) await reload();
    return result;
  }

  @override
  void dispose() {
    _loader.dispose();
    _runner.dispose();
    super.dispose();
  }
}
