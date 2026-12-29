import 'dart:async';

import 'package:contracts/contracts.dart' show GroupSummary, RoleSummary;
import 'package:flutter/foundation.dart';
import 'package:shell_core/shell_core.dart';
import 'package:ui/ui.dart';

import '../data/organization_repository.dart';
import '../shared/types/organization_types.dart';

/// State and actions of the groups and roles screen. The roles of a group
/// and every role change ask for a step-up, as the API does.
final class AccessController extends ChangeNotifier {
  /// Controller over [repository] that asks [stepUp] before the sensitive
  /// changes; call `start` once.
  AccessController(OrganizationRepository repository, {required this._stepUp})
    : _repository = repository,
      _loader = AsyncLoader(() async {
        final groups = await repository.listGroups();
        final roles = await repository.listRoles();
        return AccessCatalog(groups: groups, roles: roles);
      }),
      _runner = ActionRunner() {
    _loader.addListener(notifyListeners);
    _runner.addListener(notifyListeners);
  }

  final OrganizationRepository _repository;
  final StepUpGate _stepUp;
  final AsyncLoader<AccessCatalog> _loader;
  final ActionRunner _runner;

  /// Groups and roles: loading, loaded or failed.
  AsyncValue<AccessCatalog> get catalog => _loader.value;

  /// Whether an action is running.
  bool get isBusy => _runner.isRunning;

  /// Loads the groups and the roles.
  Future<void> start() => _loader.load();

  /// Creates a group named [name].
  Future<ActionResult<void>> createGroup(String name) =>
      _change(() => _repository.createGroup(name));

  /// Renames [group] to [name].
  Future<ActionResult<void>> renameGroup(GroupSummary group, String name) =>
      _change(() => _repository.renameGroup(group.id, name));

  /// Deletes [group].
  Future<ActionResult<void>> deleteGroup(GroupSummary group) =>
      _change(() => _repository.deleteGroup(group.id));

  /// Gives [group] the roles [roleIds] after a step-up.
  Future<ActionResult<void>> setGroupRoles(
    GroupSummary group,
    List<String> roleIds,
  ) =>
      _change(() => _repository.setGroupRoles(group.id, roleIds), stepUp: true);

  /// Creates a role named [name] with [permissions] after a step-up.
  Future<ActionResult<void>> createRole(
    String name,
    List<String> permissions,
  ) => _change(() => _repository.createRole(name, permissions), stepUp: true);

  /// Renames [role] and replaces its [permissions] after a step-up.
  Future<ActionResult<void>> updateRole(
    RoleSummary role,
    String name,
    List<String> permissions,
  ) => _change(
    () => _repository.updateRole(role.id, name, permissions),
    stepUp: true,
  );

  /// Deletes [role].
  Future<ActionResult<void>> deleteRole(RoleSummary role) =>
      _change(() => _repository.deleteRole(role.id));

  Future<ActionResult<void>> _change(
    Future<void> Function() action, {
    bool stepUp = false,
  }) async {
    if (stepUp && !await _stepUp.ensure()) return const ActionSkipped();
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
