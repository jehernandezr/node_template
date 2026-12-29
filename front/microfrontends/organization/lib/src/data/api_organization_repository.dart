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
  Future<void> createGroup(String name) async {
    await client.send(
      IdentityRoutes.createGroup,
      CreateGroupRequest(name: name),
    );
  }

  @override
  Future<void> renameGroup(String groupId, String name) async {
    await client.send(
      IdentityRoutes.updateGroup,
      UpdateGroupRequest(groupId: groupId, name: name),
    );
  }

  @override
  Future<void> deleteGroup(String groupId) => client.send(
    IdentityRoutes.deleteGroup,
    DeleteGroupRequest(groupId: groupId),
  );

  @override
  Future<void> setGroupRoles(String groupId, List<String> roleIds) =>
      client.send(
        IdentityRoutes.setGroupRoles,
        SetGroupRolesRequest(groupId: groupId, roleIds: roleIds),
      );

  @override
  Future<List<RoleSummary>> listRoles() => _collect((query) async {
    final page = await client.send(IdentityRoutes.listRoles, query);
    return (items: page.items, next: page.nextCursor);
  });

  @override
  Future<void> createRole(String name, List<String> permissions) async {
    await client.send(
      IdentityRoutes.createRole,
      CreateRoleRequest(name: name, permissions: permissions),
    );
  }

  @override
  Future<void> updateRole(
    String roleId,
    String name,
    List<String> permissions,
  ) async {
    await client.send(
      IdentityRoutes.updateRole,
      UpdateRoleRequest(roleId: roleId, name: name, permissions: permissions),
    );
  }

  @override
  Future<void> deleteRole(String roleId) =>
      client.send(IdentityRoutes.deleteRole, DeleteRoleRequest(roleId: roleId));

  @override
  Future<List<ServiceAccountSummary>> listServiceAccounts() => _collect((
    query,
  ) async {
    final page = await client.send(IdentityRoutes.listServiceAccounts, query);
    return (items: page.items, next: page.nextCursor);
  });

  @override
  Future<void> createServiceAccount(
    String name,
    List<Permission> permissions,
  ) async {
    await client.send(
      IdentityRoutes.createServiceAccount,
      CreateServiceAccountRequest(name: name, permissions: permissions),
    );
  }

  @override
  Future<void> updateServiceAccount(
    String accountId,
    String name,
    List<Permission> permissions,
  ) async {
    await client.send(
      IdentityRoutes.updateServiceAccount,
      UpdateServiceAccountRequest(
        serviceAccountId: accountId,
        name: name,
        permissions: permissions,
      ),
    );
  }

  @override
  Future<void> deleteServiceAccount(String accountId) => client.send(
    IdentityRoutes.deleteServiceAccount,
    DeleteServiceAccountRequest(serviceAccountId: accountId),
  );

  @override
  Future<List<ApiKeySummary>> listApiKeys(String accountId) =>
      _collect((query) async {
        final page = await client.send(
          IdentityRoutes.listApiKeys,
          ListApiKeysRequest(
            serviceAccountId: accountId,
            limit: query.limit,
            after: query.after,
          ),
        );
        return (items: page.items, next: page.nextCursor);
      });

  @override
  Future<CreatedApiKey> createApiKey(
    String accountId,
    ApiKeyEnvironment environment,
  ) => client.send(
    IdentityRoutes.createApiKey,
    CreateApiKeyRequest(serviceAccountId: accountId, environment: environment),
  );

  @override
  Future<CreatedApiKey> rotateApiKey(String apiKeyId) => client.send(
    IdentityRoutes.rotateApiKey,
    RotateApiKeyRequest(apiKeyId: apiKeyId),
  );

  @override
  Future<void> revokeApiKey(String apiKeyId) => client.send(
    IdentityRoutes.revokeApiKey,
    RevokeApiKeyRequest(apiKeyId: apiKeyId),
  );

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

  @override
  Future<List<CustomerPermissionDefinition>> listCustomerPermissions() async =>
      (await client.send(
        IdentityRoutes.listCustomerPermissions,
        const Empty(),
      )).items;

  @override
  Future<void> defineCustomerPermission(String key, String description) async {
    await client.send(
      IdentityRoutes.defineCustomerPermission,
      DefineCustomerPermissionRequest(key: key, description: description),
    );
  }

  @override
  Future<void> deleteCustomerPermission(String key) => client.send(
    IdentityRoutes.deleteCustomerPermission,
    DeleteCustomerPermissionRequest(key: key),
  );

  @override
  Future<List<CustomerRuleSet>> listCustomerRuleSets() async =>
      (await client.send(
        IdentityRoutes.listCustomerRuleSets,
        const Empty(),
      )).items;

  @override
  Future<void> createCustomerRuleSet(
    String name,
    List<String> permissions,
  ) async {
    await client.send(
      IdentityRoutes.createCustomerRuleSet,
      CreateCustomerRuleSetRequest(name: name, permissions: permissions),
    );
  }

  @override
  Future<void> updateCustomerRuleSet(
    String ruleSetId,
    String name,
    List<String> permissions,
  ) async {
    await client.send(
      IdentityRoutes.updateCustomerRuleSet,
      UpdateCustomerRuleSetRequest(
        ruleSetId: ruleSetId,
        name: name,
        permissions: permissions,
      ),
    );
  }

  @override
  Future<void> deleteCustomerRuleSet(String ruleSetId) => client.send(
    IdentityRoutes.deleteCustomerRuleSet,
    DeleteCustomerRuleSetRequest(ruleSetId: ruleSetId),
  );

  @override
  Future<List<CustomerGroup>> listCustomerGroups() async => (await client.send(
    IdentityRoutes.listCustomerGroups,
    const Empty(),
  )).items;

  @override
  Future<void> createCustomerGroup(
    String name, {
    required bool everyCustomer,
  }) async {
    await client.send(
      IdentityRoutes.createCustomerGroup,
      CreateCustomerGroupRequest(name: name, everyCustomer: everyCustomer),
    );
  }

  @override
  Future<void> deleteCustomerGroup(String groupId) => client.send(
    IdentityRoutes.deleteCustomerGroup,
    DeleteCustomerGroupRequest(groupId: groupId),
  );

  @override
  Future<List<CustomerGrant>> listGroupGrants(String groupId) async =>
      (await client.send(
        IdentityRoutes.listCustomerGrants,
        ListCustomerGrantsRequest(
          subject: CustomerGrantSubject.group,
          subjectId: groupId,
        ),
      )).items;

  @override
  Future<void> grantRuleSet(String groupId, String ruleSetId) async {
    await client.send(
      IdentityRoutes.createCustomerGrant,
      CreateCustomerGrantRequest(
        subject: CustomerGrantSubject.group,
        subjectId: groupId,
        ruleSetId: ruleSetId,
      ),
    );
  }

  @override
  Future<void> revokeCustomerGrant(String grantId) => client.send(
    IdentityRoutes.revokeCustomerGrant,
    RevokeCustomerGrantRequest(grantId: grantId),
  );
}
