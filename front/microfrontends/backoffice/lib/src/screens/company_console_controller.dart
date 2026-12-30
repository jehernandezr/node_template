import 'package:flutter/foundation.dart';
import 'package:ui/ui.dart';

import '../data/company_console_repository.dart';
import '../shared/enums/backoffice_enums.dart';
import '../shared/types/backoffice_types.dart';

/// State of the company console of one tenant and the changes an operator
/// applies to the company: its status, its shard group, its closing and its
/// stopped sagas.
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

  /// Whether a change is running.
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

  /// Applies [change] with the operator's [reason] and, when it succeeds,
  /// reloads the console so the company shows its new status. Returns what the
  /// change gave.
  Future<ActionResult<TenantStatus>> changeStatus(
    CompanyStatusChange change,
    String reason,
  ) async {
    final result = await _runner.run(
      () => _repository.changeStatus(_tenantId, change, reason: reason),
    );
    if (result is ActionSucceeded<TenantStatus>) {
      await _loader.load();
    }
    return result;
  }

  /// The shard groups the company can move to. Returns what the request gave.
  Future<ActionResult<List<CompanyMoveTarget>>> moveTargets() =>
      _runner.run(() => _repository.moveTargets(_tenantId));

  /// Starts the move of the company to [targetGroup] with the operator's
  /// [reason] and, when it starts, reloads the console so the move shows as a
  /// saga. Returns the id of that saga, or the failure.
  Future<ActionResult<String>> move(String targetGroup, String reason) async {
    final result = await _runner.run(
      () => _repository.move(_tenantId, targetGroup, reason: reason),
    );
    if (result is ActionSucceeded<String>) {
      await _loader.load();
    }
    return result;
  }

  /// Starts closing the suspended company for good with the operator's
  /// [reason] and, when it starts, reloads the console so the company shows
  /// as deleting. Returns the id of the saga that closes it, or the failure.
  Future<ActionResult<String>> close(String reason) async {
    final result = await _runner.run(
      () => _repository.close(_tenantId, reason: reason),
    );
    if (result is ActionSucceeded<String>) {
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
