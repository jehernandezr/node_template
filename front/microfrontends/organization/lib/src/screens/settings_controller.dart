import 'dart:async';

import 'package:contracts/contracts.dart' show TenantSummary;
import 'package:flutter/foundation.dart';
import 'package:ui/ui.dart';

import '../data/organization_repository.dart';

/// State and actions of the settings screen: the organization and its name.
final class SettingsController extends ChangeNotifier {
  /// Controller over [repository]; call `start` once.
  SettingsController(OrganizationRepository repository)
    : _repository = repository,
      _loader = AsyncLoader(repository.loadTenant),
      _runner = ActionRunner() {
    _loader.addListener(notifyListeners);
    _runner.addListener(notifyListeners);
  }

  final OrganizationRepository _repository;
  final AsyncLoader<TenantSummary> _loader;
  final ActionRunner _runner;

  /// The organization: loading, loaded or failed.
  AsyncValue<TenantSummary> get tenant => _loader.value;

  /// Whether an action is running.
  bool get isBusy => _runner.isRunning;

  /// Loads the organization.
  Future<void> start() => _loader.load();

  /// Renames the organization and reloads it.
  Future<ActionResult<void>> rename(String name) async {
    final result = await _runner.run(() => _repository.renameTenant(name));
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
