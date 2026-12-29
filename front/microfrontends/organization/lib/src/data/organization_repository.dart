import 'package:contracts/contracts.dart'
    show GroupSummary, InvitationSummary, MemberSummary, TenantSummary;
import 'package:shell_core/shell_core.dart';

/// Access to the organization of the session: its settings, members, groups
/// and invitations. Screens depend only on this interface.
///
/// The scope of the identity disposes it (see `ScopedResource`).
abstract interface class OrganizationRepository implements ScopedResource {
  /// The organization of the session.
  Future<TenantSummary> loadTenant();

  /// Changes the name of the organization.
  Future<void> renameTenant(String name);

  /// Every member of the organization.
  Future<List<MemberSummary>> listMembers();

  /// Every group of the organization.
  Future<List<GroupSummary>> listGroups();

  /// Replaces the groups of the member [userId] with [groupIds].
  Future<void> setMemberGroups(String userId, List<String> groupIds);

  /// Removes the member [userId] from the organization.
  Future<void> removeMember(String userId);

  /// Every invitation of the organization, pending or not.
  Future<List<InvitationSummary>> listInvitations();

  /// Invites [email] into [groupIds].
  Future<void> invite(String email, List<String> groupIds);

  /// Revokes the pending invitation [invitationId].
  Future<void> revokeInvitation(String invitationId);
}
