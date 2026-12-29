import 'package:contracts/contracts.dart'
    show
        ApiKeyEnvironment,
        ApiKeySummary,
        CreatedApiKey,
        CustomerGrant,
        CustomerGroup,
        CustomerPermissionDefinition,
        CustomerRuleSet,
        GroupSummary,
        InvitationSummary,
        MemberSummary,
        Permission,
        RoleSummary,
        ServiceAccountSummary,
        TenantSummary;
import 'package:shell_core/shell_core.dart';

/// Access to the organization of the session: its settings, members, groups,
/// roles, invitations, service accounts, API keys and what its customers may
/// do. Screens depend only on this interface.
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

  /// Creates a group named [name] with no roles.
  Future<void> createGroup(String name);

  /// Renames the group [groupId].
  Future<void> renameGroup(String groupId, String name);

  /// Deletes the group [groupId].
  Future<void> deleteGroup(String groupId);

  /// Replaces the roles of the group [groupId] with [roleIds].
  Future<void> setGroupRoles(String groupId, List<String> roleIds);

  /// Every role of the organization, the system ones included.
  Future<List<RoleSummary>> listRoles();

  /// Creates a role named [name] with the [permissions] wire codes.
  Future<void> createRole(String name, List<String> permissions);

  /// Replaces the name and permissions of the role [roleId].
  Future<void> updateRole(String roleId, String name, List<String> permissions);

  /// Deletes the role [roleId].
  Future<void> deleteRole(String roleId);

  /// Every service account of the organization.
  Future<List<ServiceAccountSummary>> listServiceAccounts();

  /// Creates a service account named [name] with [permissions].
  Future<void> createServiceAccount(String name, List<Permission> permissions);

  /// Replaces the name and permissions of the service account [accountId].
  Future<void> updateServiceAccount(
    String accountId,
    String name,
    List<Permission> permissions,
  );

  /// Deletes the service account [accountId] and revokes its keys.
  Future<void> deleteServiceAccount(String accountId);

  /// Every API key of the service account [accountId].
  Future<List<ApiKeySummary>> listApiKeys(String accountId);

  /// Creates an API key for [accountId] in [environment]; the secret comes
  /// only in this answer.
  Future<CreatedApiKey> createApiKey(
    String accountId,
    ApiKeyEnvironment environment,
  );

  /// Rotates the key [apiKeyId]; the old one stays valid for the grace
  /// period and the new secret comes only in this answer.
  Future<CreatedApiKey> rotateApiKey(String apiKeyId);

  /// Revokes the key [apiKeyId] at once.
  Future<void> revokeApiKey(String apiKeyId);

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

  /// The business's catalog of customer permissions.
  Future<List<CustomerPermissionDefinition>> listCustomerPermissions();

  /// Adds [key] to the catalog with [description], or changes the
  /// description of a key it has.
  Future<void> defineCustomerPermission(String key, String description);

  /// Removes [key] from the catalog; a key a rule set or grant uses stays.
  Future<void> deleteCustomerPermission(String key);

  /// Every customer rule set of the business.
  Future<List<CustomerRuleSet>> listCustomerRuleSets();

  /// Creates a rule set named [name] with the catalog keys [permissions].
  Future<void> createCustomerRuleSet(String name, List<String> permissions);

  /// Replaces the name and keys of the rule set [ruleSetId].
  Future<void> updateCustomerRuleSet(
    String ruleSetId,
    String name,
    List<String> permissions,
  );

  /// Deletes the rule set [ruleSetId] and the grants that give it.
  Future<void> deleteCustomerRuleSet(String ruleSetId);

  /// Every customer group of the business.
  Future<List<CustomerGroup>> listCustomerGroups();

  /// Creates a customer group named [name]; with [everyCustomer] it holds
  /// every customer without members.
  Future<void> createCustomerGroup(String name, {required bool everyCustomer});

  /// Deletes the customer group [groupId] and its grants.
  Future<void> deleteCustomerGroup(String groupId);

  /// The grants given to the customer group [groupId].
  Future<List<CustomerGrant>> listGroupGrants(String groupId);

  /// Gives the rule set [ruleSetId] to the customer group [groupId].
  Future<void> grantRuleSet(String groupId, String ruleSetId);

  /// Takes back the grant [grantId].
  Future<void> revokeCustomerGrant(String grantId);
}
