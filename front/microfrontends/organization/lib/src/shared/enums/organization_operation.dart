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
