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
}
