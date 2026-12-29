import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:ui/ui.dart';
import 'package:shell_core/shell_core.dart';

import '../data/account_repository.dart';
import '../shared/types/account_types.dart';

/// State and actions of the account overview: the profile, its name and its
/// email, and its deletion. Changing the email and deleting the account ask
/// for a step-up.
final class AccountOverviewController extends ChangeNotifier {
  /// Controller over [repository] that asks for a step-up before changing the
  /// email; call `start` once.
  AccountOverviewController(
    AccountRepository repository, {
    required this._stepUp,
  }) : _repository = repository,
       _loader = AsyncLoader(repository.loadProfile),
       _runner = ActionRunner() {
    _loader.addListener(notifyListeners);
    _runner.addListener(notifyListeners);
  }

  final AccountRepository _repository;
  final StepUpGate _stepUp;
  final AsyncLoader<AccountProfile> _loader;
  final ActionRunner _runner;

  /// The profile: loading, loaded or failed.
  AsyncValue<AccountProfile> get profile => _loader.value;

  /// Whether an action is running.
  bool get isBusy => _runner.isRunning;

  /// Loads the profile.
  Future<void> start() => _loader.load();

  /// Changes the display name and reloads the profile.
  Future<ActionResult<void>> rename(String name) =>
      _reloadAfter(() => _repository.updateName(name));

  /// Emails a code to [email] after a step-up.
  Future<ActionResult<void>> requestEmailChange(String email) async {
    if (!await _stepUp.ensure()) return const ActionSkipped();
    return _runner.run(() => _repository.requestEmailChange(email));
  }

  /// Confirms the new email with its [code] and reloads the profile.
  Future<ActionResult<void>> confirmEmailChange(String code) =>
      _reloadAfter(() => _repository.confirmEmailChange(code));

  /// Starts the deletion of the account after a step-up.
  Future<ActionResult<void>> deleteAccount() async {
    if (!await _stepUp.ensure()) return const ActionSkipped();
    return _runner.run(_repository.deleteAccount);
  }

  Future<ActionResult<void>> _reloadAfter(
    Future<void> Function() action,
  ) async {
    final result = await _runner.run(action);
    if (result is ActionSucceeded<void>) {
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
