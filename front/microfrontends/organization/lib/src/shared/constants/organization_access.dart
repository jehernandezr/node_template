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

  /// Listing, sending and revoking invitations.
  static final AccessRule invitations = AccessRule.permissions([
    Permission.identityInvitationsManage,
  ]);

  /// Changing the organization settings.
  static final AccessRule settings = AccessRule.permissions([
    Permission.identityTenantManage,
  ]);

  /// A recent second factor, which the API asks for before every change to
  /// the members and before an invitation.
  static final AccessRule stepUp = AccessRule.mfa(
    const Duration(minutes: MfaRules.stepUpMaxAgeMinutes),
  );
}
