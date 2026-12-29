import 'dart:async';

import 'package:contracts/contracts.dart' show TotpEnrollment;
import 'package:flutter/foundation.dart';
import 'package:ui/ui.dart';
import 'package:shell_core/shell_core.dart';

import '../data/account_repository.dart';
import '../shared/types/account_types.dart';

/// State and actions of the security screen. Every action asks for a step-up.
final class SecurityController extends ChangeNotifier {
  /// Controller over [repository] that asks for a step-up before sensitive changes.
  SecurityController(AccountRepository repository, {required this._stepUp})
    : _repository = repository,
      _loader = AsyncLoader(repository.loadSecurity),
      _runner = ActionRunner() {
    _loader.addListener(notifyListeners);
    _runner.addListener(notifyListeners);
  }

  final AccountRepository _repository;
  final StepUpGate _stepUp;
  final AsyncLoader<SecurityOverview> _loader;
  final ActionRunner _runner;

  /// MFA and passkeys: loading, loaded or failed.
  AsyncValue<SecurityOverview> get overview => _loader.value;

  /// Whether the repository can register a passkey here.
  bool get canAddPasskey => _repository.canRegisterPasskey;

  /// Whether an action is running.
  bool get isBusy => _runner.isRunning;

  /// Loads the security summary.
  Future<void> start() => _loader.load();

  /// Makes and registers a passkey named [name] after a step-up and reloads
  /// the summary.
  Future<ActionResult<void>> addPasskey(String name) async {
    if (!await _stepUp.ensure()) return const ActionSkipped();
    return _reloadAfter(() => _repository.addPasskey(name));
  }

  /// Creates the secret of an authenticator app after a step-up.
  Future<ActionResult<TotpEnrollment>> startTotp() async {
    if (!await _stepUp.ensure()) return const ActionSkipped();
    return _runner.run(_repository.startTotpEnrollment);
  }

  /// Activates the authenticator app with its first [code], reloads the
  /// summary and returns the new recovery codes.
  Future<ActionResult<List<String>>> confirmTotp(String code) =>
      _reloadAfter(() => _repository.confirmTotpEnrollment(code));

  /// Removes the authenticator app after a step-up and reloads the summary.
  Future<ActionResult<void>> removeTotp() async {
    if (!await _stepUp.ensure()) return const ActionSkipped();
    return _reloadAfter(_repository.removeTotp);
  }

  /// Replaces the [current] password with [next] after a step-up.
  Future<ActionResult<void>> changePassword({
    required String current,
    required String next,
  }) async {
    if (!await _stepUp.ensure()) return const ActionSkipped();
    return _runner.run(
      () => _repository.changePassword(current: current, next: next),
    );
  }

  /// Generates new recovery codes after a step-up and returns them.
  Future<ActionResult<List<String>>> regenerateCodes() async {
    if (!await _stepUp.ensure()) return const ActionSkipped();
    return _runner.run(_repository.regenerateRecoveryCodes);
  }

  Future<ActionResult<T>> _reloadAfter<T>(Future<T> Function() action) async {
    final result = await _runner.run(action);
    if (result is ActionSucceeded<T>) {
      unawaited(_loader.load(keepCurrent: true));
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
