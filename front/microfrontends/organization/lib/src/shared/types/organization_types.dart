import 'package:contracts/contracts.dart'
    show ApiKeySummary, GroupSummary, RoleSummary, ServiceAccountSummary;

/// One choice of a pick dialog: its [id] and the [label] shown.
typedef PickOption = ({String id, String label});

/// What a pick dialog pops: the typed text, empty when it asks for none, and
/// the ids of the ticked options in their order.
typedef Picked = ({String text, List<String> ids});

/// Members or invitations together with the groups of the organization, so a
/// screen can name the groups of each one.
final class GroupedItems<T> {
  /// [items] and the [groups] they refer to.
  const GroupedItems({required this.items, required this.groups});

  /// The members or invitations.
  final List<T> items;

  /// Every group of the organization.
  final List<GroupSummary> groups;

  /// Names of the groups in [groupIds], in the order of [groups]; ids no
  /// group has are left out.
  List<String> groupNames(List<String> groupIds) => [
    for (final group in groups)
      if (groupIds.contains(group.id)) group.name,
  ];

  /// The groups as choices of a pick dialog.
  List<PickOption> get groupOptions => [
    for (final group in groups) (id: group.id, label: group.name),
  ];
}

/// The groups and roles of the organization: who gets which permissions.
final class AccessCatalog {
  /// The [groups] and the [roles] they hold.
  const AccessCatalog({required this.groups, required this.roles});

  /// Every group.
  final List<GroupSummary> groups;

  /// Every role, the system ones included.
  final List<RoleSummary> roles;

  /// Names of the roles in [roleIds], in the order of [roles].
  List<String> roleNames(List<String> roleIds) => [
    for (final role in roles)
      if (roleIds.contains(role.id)) role.name,
  ];

  /// The roles as choices of a pick dialog.
  List<PickOption> get roleOptions => [
    for (final role in roles) (id: role.id, label: role.name),
  ];
}

/// A service account with its API keys.
typedef ServiceAccountKeys = ({
  ServiceAccountSummary account,
  List<ApiKeySummary> keys,
});
