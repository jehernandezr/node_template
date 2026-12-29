import 'dart:async';

import 'package:contracts/contracts.dart' show MemberSummary;
import 'package:flutter/foundation.dart';
import 'package:shell_core/shell_core.dart';
import 'package:ui/ui.dart';

import '../data/organization_repository.dart';
import '../shared/types/organization_types.dart';

/// State and actions of the members screen. Every change asks for a step-up.
final class MembersController extends ChangeNotifier {
  /// Controller over [repository] that asks [stepUp] before every change;
  /// call `start` once.
  MembersController(OrganizationRepository repository, {required this._stepUp})
    : _repository = repository,
      _loader = AsyncLoader(() async {
        final members = await repository.listMembers();
        final groups = await repository.listGroups();
        return GroupedItems(items: members, groups: groups);
      }),
      _runner = ActionRunner() {
    _loader.addListener(notifyListeners);
    _runner.addListener(notifyListeners);
  }

  final OrganizationRepository _repository;
  final StepUpGate _stepUp;
  final AsyncLoader<GroupedItems<MemberSummary>> _loader;
  final ActionRunner _runner;

  /// Members and groups: loading, loaded or failed.
  AsyncValue<GroupedItems<MemberSummary>> get members => _loader.value;

  /// Whether an action is running.
  bool get isBusy => _runner.isRunning;

  /// Loads the members and the groups.
  Future<void> start() => _loader.load();

  /// Replaces the groups of [member] with [groupIds].
  Future<ActionResult<void>> setGroups(
    MemberSummary member,
    List<String> groupIds,
  ) => _change(() => _repository.setMemberGroups(member.userId, groupIds));

  /// Removes [member] from the organization.
  Future<ActionResult<void>> remove(MemberSummary member) =>
      _change(() => _repository.removeMember(member.userId));

  Future<ActionResult<void>> _change(Future<void> Function() action) async {
    if (!await _stepUp.ensure()) return const ActionSkipped();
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
