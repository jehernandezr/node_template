// ignore_for_file: deprecated_member_use

// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'organization_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class OrganizationLocalizationsEn extends OrganizationLocalizations {
  OrganizationLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get screenTitle => 'Organization';

  @override
  String get loadError => 'The data could not be loaded.';

  @override
  String get membersEmpty => 'The organization has no members.';

  @override
  String groupsLine(String names) {
    return 'Groups: $names';
  }

  @override
  String get noGroups => 'No groups';

  @override
  String get groupsLabel => 'Groups';

  @override
  String get emailLabel => 'Email';

  @override
  String get memberEditGroups => 'Change groups';

  @override
  String get memberGroupsUpdated => 'Groups updated';

  @override
  String get memberRemove => 'Remove from the organization';

  @override
  String memberRemoveMessage(String name) {
    return '$name will lose access to the organization.';
  }

  @override
  String get memberRemoved => 'Member removed';

  @override
  String get invitationsTitle => 'Invitations';

  @override
  String get invitationsEmpty => 'There are no invitations.';

  @override
  String get invite => 'Invite';

  @override
  String get invitationSent => 'Invitation sent';

  @override
  String get invitationRevoke => 'Revoke';

  @override
  String get invitationRevoked => 'Invitation revoked';

  @override
  String invitationExpires(String date) {
    return 'Expires on $date';
  }

  @override
  String get invitationPending => 'Pending';

  @override
  String get invitationAccepted => 'Accepted';

  @override
  String get invitationRevokedStatus => 'Revoked';

  @override
  String get invitationExpired => 'Expired';

  @override
  String get settingsTitle => 'Settings';

  @override
  String get settingsName => 'Name';

  @override
  String get settingsSlug => 'Identifier';

  @override
  String get settingsRegion => 'Region';

  @override
  String get settingsRename => 'Change name';

  @override
  String get settingsRenamed => 'Name updated';

  @override
  String get accessTitle => 'Groups and roles';

  @override
  String get rolesLabel => 'Roles';

  @override
  String get nameLabel => 'Name';

  @override
  String get groupCreate => 'New group';

  @override
  String get groupRename => 'Rename';

  @override
  String get groupDelete => 'Delete group';

  @override
  String groupDeleteMessage(String name) {
    return 'Its members will lose the roles of $name.';
  }

  @override
  String get groupRoles => 'Change roles';

  @override
  String groupMembers(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count members',
      one: '1 member',
    );
    return '$_temp0';
  }

  @override
  String rolesLine(String names) {
    return 'Roles: $names';
  }

  @override
  String get noRoles => 'No roles';

  @override
  String get groupSaved => 'Group saved';

  @override
  String get groupDeleted => 'Group deleted';

  @override
  String get roleCreate => 'New role';

  @override
  String get roleEdit => 'Edit role';

  @override
  String get roleDelete => 'Delete role';

  @override
  String roleDeleteMessage(String name) {
    return 'Groups with $name will lose its permissions.';
  }

  @override
  String rolePermissions(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count permissions',
      one: '1 permission',
    );
    return '$_temp0';
  }

  @override
  String get permissionsLabel => 'Permissions';

  @override
  String get roleSaved => 'Role saved';

  @override
  String get roleDeleted => 'Role deleted';

  @override
  String get systemLabel => 'System';

  @override
  String get serviceAccountsTitle => 'Service accounts';

  @override
  String get accountsEmpty => 'There are no service accounts yet.';

  @override
  String get accountCreate => 'New account';

  @override
  String get accountEdit => 'Edit account';

  @override
  String get accountDelete => 'Delete account';

  @override
  String accountDeleteMessage(String name) {
    return 'The keys of $name will be revoked.';
  }

  @override
  String get accountSaved => 'Account saved';

  @override
  String get accountDeleted => 'Account deleted';

  @override
  String get accountDisabled => 'Disabled';

  @override
  String get keyCreateLive => 'New live key';

  @override
  String get keyCreateTest => 'New test key';

  @override
  String get keyRotate => 'Rotate key';

  @override
  String get keyRevoke => 'Revoke key';

  @override
  String get keyRevoked => 'Key revoked';

  @override
  String keyLine(String environment, String status) {
    String _temp0 = intl.Intl.selectLogic(environment, {
      'live': 'Live',
      'other': 'Test',
    });
    String _temp1 = intl.Intl.selectLogic(status, {
      'active': 'Active',
      'rotated': 'Rotated',
      'other': 'Revoked',
    });
    return '$_temp0 · $_temp1';
  }

  @override
  String keyLastUsed(String date) {
    return 'Last used: $date';
  }

  @override
  String get keySecretTitle => 'Save the key';

  @override
  String keySecretMessage(String secret) {
    return 'Copy it now: it will not be shown again.\n\n$secret';
  }

  @override
  String get keySecretDone => 'I saved it';

  @override
  String get customerAccessTitle => 'Customer access';

  @override
  String get customerPermissionsLabel => 'Customer permissions';

  @override
  String get customerPermissionAdd => 'New permission';

  @override
  String get customerPermissionKeyLabel => 'Key, such as orders:place';

  @override
  String get customerPermissionDescriptionLabel => 'Description';

  @override
  String get customerPermissionEdit => 'Change description';

  @override
  String get customerPermissionDelete => 'Delete permission';

  @override
  String customerPermissionDeleteMessage(String key) {
    return '$key leaves the catalog. A key still in a rule set or a grant stays.';
  }

  @override
  String get customerPermissionSaved => 'Permission saved';

  @override
  String get customerPermissionDeleted => 'Permission deleted';

  @override
  String get customerRuleSetsLabel => 'Rule sets';

  @override
  String get customerRuleSetCreate => 'New rule set';

  @override
  String get customerRuleSetEdit => 'Edit rule set';

  @override
  String get customerRuleSetDelete => 'Delete rule set';

  @override
  String customerRuleSetDeleteMessage(String name) {
    return 'The groups given $name lose its permissions.';
  }

  @override
  String get customerRuleSetSaved => 'Rule set saved';

  @override
  String get customerRuleSetDeleted => 'Rule set deleted';

  @override
  String get customerGroupsLabel => 'Customer groups';

  @override
  String get customerGroupCreate => 'New customer group';

  @override
  String get customerGroupEveryCustomer => 'Every customer';

  @override
  String get customerGroupOptionsLabel => 'Who belongs';

  @override
  String get customerGroupRuleSets => 'Rule sets';

  @override
  String get customerGroupDelete => 'Delete customer group';

  @override
  String customerGroupDeleteMessage(String name) {
    return 'Its customers lose what $name gives them.';
  }

  @override
  String get customerGroupSaved => 'Customer group saved';

  @override
  String get customerGroupDeleted => 'Customer group deleted';

  @override
  String ruleSetsLine(String names) {
    return 'Rule sets: $names';
  }

  @override
  String get noRuleSets => 'No rule sets';
}
