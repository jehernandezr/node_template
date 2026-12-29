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
}
