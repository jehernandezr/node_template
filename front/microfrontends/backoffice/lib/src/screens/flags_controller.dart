import 'package:flutter/foundation.dart';
import 'package:ui/ui.dart';

import '../data/feature_flags_repository.dart';
import '../shared/enums/backoffice_enums.dart';
import '../shared/types/backoffice_types.dart';

/// State of the feature flags of the selected service.
final class FlagsController extends ChangeNotifier {
  /// Controller over [repository], showing the rules of [service] when given.
  FlagsController(FeatureFlagsRepository repository, {this.service})
    : _repository = repository,
      _loader = service == null
          ? null
          : AsyncLoader<ServiceFlags>(() => repository.flags(service)),
      _runner = ActionRunner() {
    _loader?.addListener(notifyListeners);
    _runner.addListener(notifyListeners);
  }

  final FeatureFlagsRepository _repository;
  final AsyncLoader<ServiceFlags>? _loader;
  final ActionRunner _runner;

  /// The selected service, or null when none is selected.
  final String? service;

  /// Rules of [service]; null when no service is selected.
  AsyncValue<ServiceFlags>? get flags => _loader?.value;

  /// Whether a change is in flight.
  bool get isBusy => _runner.isRunning;

  /// Loads the rules of [service].
  Future<void> start() => _loader?.load() ?? Future<void>.value();

  /// Reloads the rules, keeping the current list on screen.
  Future<void> reload() =>
      _loader?.load(keepCurrent: true) ?? Future<void>.value();

  /// Stores [rule] with the operator's [reason] and reloads the rules.
  /// Returns [ActionSkipped] without a selected service.
  Future<ActionResult<FlagChange>> save(FlagRuleView rule, String reason) =>
      _change((service) => _repository.put(service, rule, reason: reason));

  /// Removes the stored rule of [flag] with the operator's [reason] and
  /// reloads the rules. Returns [ActionSkipped] without a selected service.
  Future<ActionResult<FlagChange>> remove(String flag, String reason) =>
      _change((service) => _repository.remove(service, flag, reason: reason));

  Future<ActionResult<FlagChange>> _change(
    Future<FlagChange> Function(String service) action,
  ) async {
    final selected = service;
    if (selected == null) return const ActionSkipped<FlagChange>();
    final result = await _runner.run(() => action(selected));
    if (result is ActionSucceeded<FlagChange>) await reload();
    return result;
  }

  @override
  void dispose() {
    _loader?.dispose();
    _runner.dispose();
    super.dispose();
  }
}
