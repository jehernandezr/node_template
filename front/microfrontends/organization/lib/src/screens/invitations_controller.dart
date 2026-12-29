import 'dart:async';

import 'package:contracts/contracts.dart' show InvitationSummary;
import 'package:flutter/foundation.dart';
import 'package:shell_core/shell_core.dart';
import 'package:ui/ui.dart';

import '../data/organization_repository.dart';
import '../shared/types/organization_types.dart';

/// State and actions of the invitations screen. Sending one asks for a
/// step-up; revoking one does not.
final class InvitationsController extends ChangeNotifier {
  /// Controller over [repository] that asks [stepUp] before an invitation;
  /// call `start` once.
  InvitationsController(
    OrganizationRepository repository, {
    required this._stepUp,
  }) : _repository = repository,
       _loader = AsyncLoader(() async {
         final invitations = await repository.listInvitations();
         final groups = await repository.listGroups();
         return GroupedItems(items: invitations, groups: groups);
       }),
       _runner = ActionRunner() {
    _loader.addListener(notifyListeners);
    _runner.addListener(notifyListeners);
  }

  final OrganizationRepository _repository;
  final StepUpGate _stepUp;
  final AsyncLoader<GroupedItems<InvitationSummary>> _loader;
  final ActionRunner _runner;

  /// Invitations and groups: loading, loaded or failed.
  AsyncValue<GroupedItems<InvitationSummary>> get invitations => _loader.value;

  /// Whether an action is running.
  bool get isBusy => _runner.isRunning;

  /// Loads the invitations and the groups.
  Future<void> start() => _loader.load();

  /// Invites [email] into [groupIds] after a step-up.
  Future<ActionResult<void>> invite(String email, List<String> groupIds) async {
    if (!await _stepUp.ensure()) return const ActionSkipped();
    return _reloadAfter(() => _repository.invite(email, groupIds));
  }

  /// Revokes the pending [invitation].
  Future<ActionResult<void>> revoke(InvitationSummary invitation) =>
      _reloadAfter(() => _repository.revokeInvitation(invitation.id));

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
