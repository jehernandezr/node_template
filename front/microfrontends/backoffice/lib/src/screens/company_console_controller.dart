import 'package:flutter/foundation.dart';
import 'package:ui/ui.dart';

import '../data/company_console_repository.dart';
import '../shared/enums/backoffice_enums.dart';
import '../shared/types/backoffice_types.dart';

/// State of the company console of one tenant.
final class CompanyConsoleController extends ChangeNotifier {
  /// Controller of the console of [tenantId] over [repository].
  CompanyConsoleController(
    CompanyConsoleRepository repository, {
    required String tenantId,
  }) : _repository = repository,
       _tenantId = tenantId {
    _loader = AsyncLoader<CompanyConsole>(() => repository.console(tenantId));
    _runner = ActionRunner();
    _loader.addListener(notifyListeners);
    _runner.addListener(notifyListeners);
  }

  final CompanyConsoleRepository _repository;
  final String _tenantId;
  late final AsyncLoader<CompanyConsole> _loader;
  late final ActionRunner _runner;

  /// The console with the panels the operator's role can see.
  AsyncValue<CompanyConsole> get console => _loader.value;

  /// Whether an intervention is running.
  bool get isBusy => _runner.isRunning;

  /// Loads the console; also the retry.
  Future<void> start() => _loader.load();

  /// Applies [action] to the saga [sagaId] with the operator's [reason] and,
  /// when it succeeds, reloads the console so the saga shows where it went.
  /// Returns what the intervention gave.
  Future<ActionResult<SagaStatus?>> intervene(
    String sagaId,
    SagaManualAction action,
    String reason,
  ) async {
    final result = await _runner.run(
      () =>
          _repository.interveneSaga(_tenantId, sagaId, action, reason: reason),
    );
    if (result is ActionSucceeded<SagaStatus?>) {
      await _loader.load();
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
