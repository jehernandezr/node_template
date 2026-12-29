import 'dart:async';

import 'package:contracts/contracts.dart'
    show
        ApiKeyEnvironment,
        ApiKeySummary,
        CreatedApiKey,
        Permission,
        ServiceAccountSummary;
import 'package:flutter/foundation.dart';
import 'package:shell_core/shell_core.dart';
import 'package:ui/ui.dart';

import '../data/organization_repository.dart';
import '../shared/types/organization_types.dart';

/// State and actions of the service accounts screen. Every change but a
/// deletion asks for a step-up, as the API does.
final class ServiceAccountsController extends ChangeNotifier {
  /// Controller over [repository] that asks [stepUp] before the sensitive
  /// changes; call `start` once.
  ServiceAccountsController(
    OrganizationRepository repository, {
    required this._stepUp,
  }) : _repository = repository,
       _loader = AsyncLoader(() async {
         final accounts = await repository.listServiceAccounts();
         return [
           for (final account in accounts)
             (account: account, keys: await repository.listApiKeys(account.id)),
         ];
       }),
       _runner = ActionRunner() {
    _loader.addListener(notifyListeners);
    _runner.addListener(notifyListeners);
  }

  final OrganizationRepository _repository;
  final StepUpGate _stepUp;
  final AsyncLoader<List<ServiceAccountKeys>> _loader;
  final ActionRunner _runner;

  /// The accounts with their keys: loading, loaded or failed.
  AsyncValue<List<ServiceAccountKeys>> get accounts => _loader.value;

  /// Whether an action is running.
  bool get isBusy => _runner.isRunning;

  /// Loads the accounts and their keys.
  Future<void> start() => _loader.load();

  /// Creates an account named [name] with [permissions] after a step-up.
  Future<ActionResult<void>> createAccount(
    String name,
    List<Permission> permissions,
  ) => _change(() => _repository.createServiceAccount(name, permissions));

  /// Renames [account] and replaces its [permissions] after a step-up.
  Future<ActionResult<void>> updateAccount(
    ServiceAccountSummary account,
    String name,
    List<Permission> permissions,
  ) => _change(
    () => _repository.updateServiceAccount(account.id, name, permissions),
  );

  /// Deletes [account] and revokes its keys.
  Future<ActionResult<void>> deleteAccount(ServiceAccountSummary account) =>
      _change(
        () => _repository.deleteServiceAccount(account.id),
        stepUp: false,
      );

  /// Creates a key for [account] in [environment] after a step-up; the
  /// result carries the secret, shown only once.
  Future<ActionResult<CreatedApiKey>> createKey(
    ServiceAccountSummary account,
    ApiKeyEnvironment environment,
  ) => _change(() => _repository.createApiKey(account.id, environment));

  /// Rotates [key] after a step-up; the result carries the new secret.
  Future<ActionResult<CreatedApiKey>> rotateKey(ApiKeySummary key) =>
      _change(() => _repository.rotateApiKey(key.id));

  /// Revokes [key] at once after a step-up.
  Future<ActionResult<void>> revokeKey(ApiKeySummary key) =>
      _change(() => _repository.revokeApiKey(key.id));

  Future<ActionResult<T>> _change<T>(
    Future<T> Function() action, {
    bool stepUp = true,
  }) async {
    if (stepUp && !await _stepUp.ensure()) return ActionSkipped<T>();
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
