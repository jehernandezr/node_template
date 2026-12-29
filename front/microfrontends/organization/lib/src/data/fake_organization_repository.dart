import 'package:contracts/contracts.dart';
import 'package:shell_core/shell_core.dart';

import '../shared/enums/organization_operation.dart';
import 'organization_repository.dart';

/// In-memory repository with a sample organization for the demo mode, which
/// serves every operation. Latency, programmed failures and the clock come
/// from [DemoBehavior].
final class FakeOrganizationRepository implements OrganizationRepository {
  /// Demo repository; without lists it holds the sample members, groups and
  /// invitations.
  FakeOrganizationRepository({
    DemoBehavior? behavior,
    List<MemberSummary>? members,
    List<InvitationSummary>? invitations,
  }) : _behavior = behavior ?? DemoBehavior(),
       _members = List.of(members ?? _sampleMembers()),
       _invitations = List.of(invitations ?? _sampleInvitations());

  /// Ids of the sample groups: owners, admins and members.
  static const List<String> sampleGroupIds = [
    '0193f1c2-0000-7000-8000-0000000000a1',
    '0193f1c2-0000-7000-8000-0000000000a2',
    '0193f1c2-0000-7000-8000-0000000000a3',
  ];

  /// Ids of the sample members: Ana, Luis and Marta.
  static const List<String> sampleMemberIds = [
    '0193f1c2-0000-7000-8000-0000000000b1',
    '0193f1c2-0000-7000-8000-0000000000b2',
    '0193f1c2-0000-7000-8000-0000000000b3',
  ];

  /// Id of the sample pending invitation.
  static const String sampleInvitationId =
      '0193f1c2-0000-7000-8000-0000000000c1';

  static const List<GroupSummary> _groups = [
    GroupSummary(
      id: '0193f1c2-0000-7000-8000-0000000000a1',
      name: 'Propietarios',
      system: true,
      roleIds: [],
      memberCount: 1,
    ),
    GroupSummary(
      id: '0193f1c2-0000-7000-8000-0000000000a2',
      name: 'Administradores',
      system: true,
      roleIds: [],
      memberCount: 1,
    ),
    GroupSummary(
      id: '0193f1c2-0000-7000-8000-0000000000a3',
      name: 'Miembros',
      system: true,
      roleIds: [],
      memberCount: 2,
    ),
  ];

  final DemoBehavior _behavior;
  final List<MemberSummary> _members;
  final List<InvitationSummary> _invitations;
  String _tenantName = 'Organización demo';

  /// Whether the scope already released this repository.
  bool get isDisposed => _behavior.isDisposed;

  @override
  void dispose() => _behavior.dispose();

  Future<T> _respond<T>(
    T Function() compute,
    OrganizationOperation operation,
  ) => _behavior.respond(compute, operation: operation);

  @override
  Future<TenantSummary> loadTenant() => _respond(
    () => TenantSummary(
      id: '0193f1c2-0000-7000-8000-0000000000d1',
      slug: 'demo',
      name: _tenantName,
      region: 'co',
      kind: TenantKind.organization,
      status: TenantLifecycle.active,
      customerSignUp: CustomerSignUpMode.closed,
      customerGuests: CustomerGuestMode.closed,
      customerGuestRetentionDays: null,
    ),
    OrganizationOperation.loadTenant,
  );

  @override
  Future<void> renameTenant(String name) => _respond<void>(
    () => _tenantName = name,
    OrganizationOperation.renameTenant,
  );

  @override
  Future<List<MemberSummary>> listMembers() =>
      _respond(() => List.of(_members), OrganizationOperation.listMembers);

  @override
  Future<List<GroupSummary>> listGroups() =>
      _respond(() => List.of(_groups), OrganizationOperation.listGroups);

  @override
  Future<void> setMemberGroups(String userId, List<String> groupIds) =>
      _respond<void>(() {
        final index = _memberIndex(userId);
        final member = _members[index];
        _members[index] = MemberSummary(
          userId: member.userId,
          email: member.email,
          displayName: member.displayName,
          groupIds: List.of(groupIds),
          joinedAt: member.joinedAt,
        );
      }, OrganizationOperation.setMemberGroups);

  @override
  Future<void> removeMember(String userId) => _respond<void>(
    () => _members.removeAt(_memberIndex(userId)),
    OrganizationOperation.removeMember,
  );

  @override
  Future<List<InvitationSummary>> listInvitations() => _respond(
    () => List.of(_invitations),
    OrganizationOperation.listInvitations,
  );

  @override
  Future<void> invite(String email, List<String> groupIds) =>
      _respond<void>(() {
        final next = _invitations.length + 1;
        _invitations.insert(
          0,
          InvitationSummary(
            id: '0193f1c2-0000-7000-8001-${'$next'.padLeft(12, '0')}',
            email: email,
            groupIds: List.of(groupIds),
            status: InvitationStatus.pending,
            expiresAt: _behavior.now().add(const Duration(days: 7)),
            invitedBy: sampleMemberIds.first,
          ),
        );
      }, OrganizationOperation.invite);

  @override
  Future<void> revokeInvitation(String invitationId) => _respond<void>(() {
    final index = _invitations.indexWhere((i) => i.id == invitationId);
    if (index == -1) throw StateError('$invitationId is not an invitation');
    final invitation = _invitations[index];
    _invitations[index] = InvitationSummary(
      id: invitation.id,
      email: invitation.email,
      groupIds: invitation.groupIds,
      status: InvitationStatus.revoked,
      expiresAt: invitation.expiresAt,
      invitedBy: invitation.invitedBy,
    );
  }, OrganizationOperation.revokeInvitation);

  int _memberIndex(String userId) {
    final index = _members.indexWhere((m) => m.userId == userId);
    if (index == -1) throw StateError('$userId is not a member');
    return index;
  }

  static List<MemberSummary> _sampleMembers() => [
    MemberSummary(
      userId: sampleMemberIds[0],
      email: 'ana@ejemplo.com',
      displayName: 'Ana Pérez',
      groupIds: [sampleGroupIds[0]],
      joinedAt: DateTime.utc(2026, 1, 10),
    ),
    MemberSummary(
      userId: sampleMemberIds[1],
      email: 'luis@ejemplo.com',
      displayName: 'Luis Gómez',
      groupIds: [sampleGroupIds[1], sampleGroupIds[2]],
      joinedAt: DateTime.utc(2026, 3, 2),
    ),
    MemberSummary(
      userId: sampleMemberIds[2],
      email: 'marta@ejemplo.com',
      displayName: 'Marta Ruiz',
      groupIds: [sampleGroupIds[2]],
      joinedAt: DateTime.utc(2026, 6, 21),
    ),
  ];

  static List<InvitationSummary> _sampleInvitations() => [
    InvitationSummary(
      id: sampleInvitationId,
      email: 'nuevo@ejemplo.com',
      groupIds: [sampleGroupIds[2]],
      status: InvitationStatus.pending,
      expiresAt: DateTime.utc(2027, 1, 5),
      invitedBy: sampleMemberIds[0],
    ),
  ];
}
