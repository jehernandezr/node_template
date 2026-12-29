import 'package:contracts/contracts.dart' show GroupSummary;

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
}
