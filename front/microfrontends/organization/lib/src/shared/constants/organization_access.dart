import 'package:contracts/contracts.dart' show MfaRules;
import 'package:shell_core/shell_core.dart';

/// Access to the organization microfrontend and its actions. The API still
/// decides; these rules only hide what the session cannot do.
abstract final class OrganizationAccess {
  /// Reading the members and groups, which guards the microfrontend.
  static final AccessRule read = AccessRule.permissions([
    Permission.identityMembersRead,
  ]);

  /// Changing the groups of a member or removing one.
  static final AccessRule manageMembers = AccessRule.permissions([
    Permission.identityMembersRead,
    Permission.identityMembersManage,
  ]);

  /// Creating, renaming and deleting groups and choosing their roles.
  static final AccessRule manageGroups = AccessRule.permissions([
    Permission.identityMembersRead,
    Permission.identityGroupsManage,
  ]);

  /// Creating, changing and deleting roles.
  static final AccessRule manageRoles = AccessRule.permissions([
    Permission.identityMembersRead,
    Permission.identityRolesManage,
  ]);

  /// Listing, sending and revoking invitations.
  static final AccessRule invitations = AccessRule.permissions([
    Permission.identityInvitationsManage,
  ]);

  /// Listing, creating, changing and deleting service accounts.
  static final AccessRule serviceAccounts = AccessRule.permissions([
    Permission.identityServiceAccountsManage,
  ]);

  /// Listing, creating, rotating and revoking API keys.
  static final AccessRule apiKeys = AccessRule.permissions([
    Permission.identityServiceAccountsManage,
    Permission.identityApiKeysManage,
  ]);

  /// Reading the customer permissions, rule sets, groups and grants.
  static final AccessRule customersRead = AccessRule.permissions([
    Permission.identityCustomersRead,
  ]);

  /// Changing the customer permissions, rule sets, groups and grants.
  static final AccessRule manageCustomerAccess = AccessRule.permissions([
    Permission.identityCustomersRead,
    Permission.identityCustomerAccessManage,
  ]);

  /// Changing the organization settings.
  static final AccessRule settings = AccessRule.permissions([
    Permission.identityTenantManage,
  ]);

  /// A recent second factor, which the API asks for before every change to
  /// the members, an invitation, the roles of a group, a role, a service
  /// account and an API key.
  static final AccessRule stepUp = AccessRule.mfa(
    const Duration(minutes: MfaRules.stepUpMaxAgeMinutes),
  );
}
