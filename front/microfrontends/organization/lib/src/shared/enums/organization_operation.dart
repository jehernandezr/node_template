/// Operations of the organization repository, so a demo failure can target
/// one call.
enum OrganizationOperation {
  /// Loading the organization.
  loadTenant,

  /// Renaming the organization.
  renameTenant,

  /// Listing the members.
  listMembers,

  /// Listing the groups.
  listGroups,

  /// Creating a group.
  createGroup,

  /// Renaming a group.
  renameGroup,

  /// Deleting a group.
  deleteGroup,

  /// Replacing the roles of a group.
  setGroupRoles,

  /// Listing the roles.
  listRoles,

  /// Creating a role.
  createRole,

  /// Changing a role.
  updateRole,

  /// Deleting a role.
  deleteRole,

  /// Replacing the groups of a member.
  setMemberGroups,

  /// Removing a member.
  removeMember,

  /// Listing the invitations.
  listInvitations,

  /// Sending an invitation.
  invite,

  /// Revoking an invitation.
  revokeInvitation,
}
