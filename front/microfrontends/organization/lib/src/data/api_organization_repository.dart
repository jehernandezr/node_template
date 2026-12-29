import 'package:api/api.dart';
import 'package:contracts/contracts.dart';

import '../shared/constants/organization_paths.dart';
import 'organization_repository.dart';

/// Repository over the tenant routes of the `identity` API.
///
/// It uses the generated [IdentityRoutes] with [ApiClient], which validates
/// each request before calling over HTTP.
final class ApiOrganizationRepository implements OrganizationRepository {
  /// Repository over the identity API through [client].
  ApiOrganizationRepository({required this.client});

  /// Client that calls the identity API.
  final ApiClient client;

  Future<List<T>> _collect<T>(
    Future<({List<T> items, String? next})> Function(PageQuery query) fetch,
  ) async {
    final all = <T>[];
    String? after;
    for (var page = 0; page < organizationMaxPages; page++) {
      final result = await fetch(
        PageQuery(limit: organizationPageSize, after: after),
      );
      all.addAll(result.items);
      after = result.next;
      if (after == null) break;
    }
    return all;
  }

  @override
  Future<TenantSummary> loadTenant() =>
      client.send(IdentityRoutes.getTenant, const Empty());

  @override
  Future<void> renameTenant(String name) async {
    await client.send(
      IdentityRoutes.updateTenant,
      UpdateTenantRequest(name: name),
    );
  }

  @override
  Future<List<MemberSummary>> listMembers() => _collect((query) async {
    final page = await client.send(IdentityRoutes.listMembers, query);
    return (items: page.items, next: page.nextCursor);
  });

  @override
  Future<List<GroupSummary>> listGroups() => _collect((query) async {
    final page = await client.send(IdentityRoutes.listGroups, query);
    return (items: page.items, next: page.nextCursor);
  });

  @override
  Future<void> setMemberGroups(String userId, List<String> groupIds) =>
      client.send(
        IdentityRoutes.setMemberGroups,
        SetMemberGroupsRequest(userId: userId, groupIds: groupIds),
      );

  @override
  Future<void> removeMember(String userId) => client.send(
    IdentityRoutes.removeMember,
    RemoveMemberRequest(userId: userId),
  );

  @override
  Future<List<InvitationSummary>> listInvitations() => _collect((query) async {
    final page = await client.send(IdentityRoutes.listInvitations, query);
    return (items: page.items, next: page.nextCursor);
  });

  @override
  Future<void> invite(String email, List<String> groupIds) async {
    await client.send(
      IdentityRoutes.inviteUser,
      InviteUserRequest(email: email, groupIds: groupIds),
    );
  }

  @override
  Future<void> revokeInvitation(String invitationId) => client.send(
    IdentityRoutes.revokeInvitation,
    RevokeInvitationRequest(invitationId: invitationId),
  );

  @override
  void dispose() {}
}
