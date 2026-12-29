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

  /// Listing the service accounts.
  listServiceAccounts,

  /// Creating a service account.
  createServiceAccount,

  /// Changing a service account.
  updateServiceAccount,

  /// Deleting a service account.
  deleteServiceAccount,

  /// Listing the API keys of a service account.
  listApiKeys,

  /// Creating an API key.
  createApiKey,

  /// Rotating an API key.
  rotateApiKey,

  /// Revoking an API key.
  revokeApiKey,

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

  /// Listing the customer permissions.
  listCustomerPermissions,

  /// Defining a customer permission.
  defineCustomerPermission,

  /// Deleting a customer permission.
  deleteCustomerPermission,

  /// Listing the customer rule sets.
  listCustomerRuleSets,

  /// Creating a customer rule set.
  createCustomerRuleSet,

  /// Changing a customer rule set.
  updateCustomerRuleSet,

  /// Deleting a customer rule set.
  deleteCustomerRuleSet,

  /// Listing the customer groups.
  listCustomerGroups,

  /// Creating a customer group.
  createCustomerGroup,

  /// Deleting a customer group.
  deleteCustomerGroup,

  /// Listing the grants of a customer group.
  listGroupGrants,

  /// Giving a rule set to a customer group.
  grantRuleSet,

  /// Taking back a customer grant.
  revokeCustomerGrant,
}
