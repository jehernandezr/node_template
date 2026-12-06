/** Error codes of the identity service. */
export enum IdentityErrorCode {
  AuthInvalidCredentials = 'IDENTITY.AUTH.INVALID_CREDENTIALS',
  MfaTokenInvalid = 'IDENTITY.MFA.TOKEN_INVALID',
  MfaCodeInvalid = 'IDENTITY.MFA.CODE_INVALID',
  MfaCodeExpired = 'IDENTITY.MFA.CODE_EXPIRED',
  MfaTooManyAttempts = 'IDENTITY.MFA.TOO_MANY_ATTEMPTS',
  MfaStepUpRequired = 'IDENTITY.MFA.STEP_UP_REQUIRED',
  MfaMethodUnavailable = 'IDENTITY.MFA.METHOD_UNAVAILABLE',
  SessionRevoked = 'IDENTITY.SESSION.REVOKED',
  SessionExpired = 'IDENTITY.SESSION.EXPIRED',
  SessionReused = 'IDENTITY.SESSION.REUSED',
  TokenStalePermissions = 'IDENTITY.TOKEN.STALE_PERMISSIONS',
  TokenRevoked = 'IDENTITY.TOKEN.REVOKED',
  UserNotFound = 'IDENTITY.USER.NOT_FOUND',
  UserSuspended = 'IDENTITY.USER.SUSPENDED',
  TenantSuspended = 'IDENTITY.TENANT.SUSPENDED',
  AuthEmailNotVerified = 'IDENTITY.AUTH.EMAIL_NOT_VERIFIED',
  UserEmailVerificationInvalid = 'IDENTITY.USER.EMAIL_VERIFICATION_INVALID',
  PasswordPolicyViolation = 'IDENTITY.PASSWORD.POLICY_VIOLATION',
  PasswordBreached = 'IDENTITY.PASSWORD.BREACHED',
  PasswordCurrentInvalid = 'IDENTITY.PASSWORD.CURRENT_INVALID',
  PasswordResetInvalid = 'IDENTITY.PASSWORD.RESET_INVALID',
  DeviceSignatureInvalid = 'IDENTITY.DEVICE.SIGNATURE_INVALID',
  DeviceKeyInvalid = 'IDENTITY.DEVICE.KEY_INVALID',
  MfaRecoveryNotReady = 'IDENTITY.MFA.RECOVERY_NOT_READY',
  MfaFactorAlreadyEnrolled = 'IDENTITY.MFA.FACTOR_ALREADY_ENROLLED',
  MfaFactorNotEnrolled = 'IDENTITY.MFA.FACTOR_NOT_ENROLLED',
  PasskeyVerificationFailed = 'IDENTITY.PASSKEY.VERIFICATION_FAILED',
  PasskeyChallengeExpired = 'IDENTITY.PASSKEY.CHALLENGE_EXPIRED',
  TenantNotFound = 'IDENTITY.TENANT.NOT_FOUND',
  TenantSlugTaken = 'IDENTITY.TENANT.SLUG_TAKEN',
  TenantNotMember = 'IDENTITY.TENANT.NOT_MEMBER',
  TenantMoveNotMovable = 'IDENTITY.TENANT_MOVE.NOT_MOVABLE',
  TenantMoveUnknownTarget = 'IDENTITY.TENANT_MOVE.UNKNOWN_TARGET',
  TenantMoveInProgress = 'IDENTITY.TENANT_MOVE.IN_PROGRESS',
  AccessLastOwner = 'IDENTITY.ACCESS.LAST_OWNER',
  AccessSystemRoleImmutable = 'IDENTITY.ACCESS.SYSTEM_ROLE_IMMUTABLE',
  AccessNameTaken = 'IDENTITY.ACCESS.NAME_TAKEN',
  InvitationInvalid = 'IDENTITY.INVITATION.INVALID',
  InvitationEmailMismatch = 'IDENTITY.INVITATION.EMAIL_MISMATCH',
  ApiKeyInvalid = 'IDENTITY.API_KEY.INVALID',
  ApiKeyExpired = 'IDENTITY.API_KEY.EXPIRED',
  ApiKeyIpNotAllowed = 'IDENTITY.API_KEY.IP_NOT_ALLOWED',
  ApiKeyPermissionNotGrantable = 'IDENTITY.API_KEY.PERMISSION_NOT_GRANTABLE',
  ServiceAccountDisabled = 'IDENTITY.SERVICE_ACCOUNT.DISABLED',
}

/** Ids of the public routes of identity. */
export enum IdentityRoute {
  SignIn = 'identity.auth.sign-in',
  RequestMfaChallenge = 'identity.auth.mfa-challenge',
  VerifyMfa = 'identity.auth.mfa-verify',
  RefreshSession = 'identity.auth.refresh',
  SignOut = 'identity.auth.sign-out',
  StartStepUp = 'identity.step-up.start',
  RequestStepUpChallenge = 'identity.step-up.challenge',
  VerifyStepUp = 'identity.step-up.verify',
  GetSessionAccess = 'identity.me.access',
  ListSessions = 'identity.sessions.list',
  RevokeSession = 'identity.sessions.revoke',
  RevokeOtherSessions = 'identity.sessions.revoke-others',
  ListDevices = 'identity.devices.list',
  SignUp = 'identity.auth.sign-up',
  ResendEmailVerification = 'identity.auth.email-verification-resend',
  ConfirmEmailVerification = 'identity.auth.email-verification-confirm',
  ChangePassword = 'identity.me.password-change',
  RequestPasswordReset = 'identity.auth.password-reset-request',
  ConfirmPasswordReset = 'identity.auth.password-reset-confirm',
  GetProfile = 'identity.me.profile',
  UpdateProfile = 'identity.me.profile-update',
  RequestEmailChange = 'identity.me.email-change',
  ConfirmEmailChange = 'identity.me.email-change-confirm',
  GetJwks = 'identity.auth.jwks',
  RemoveDevice = 'identity.devices.remove',
  UntrustDevice = 'identity.devices.untrust',
  UpdatePushToken = 'identity.devices.push-token',
  PullDeviceApprovals = 'identity.device-approvals.pull',
  DenyDeviceApproval = 'identity.device-approvals.deny',
  StartTotpEnrollment = 'identity.mfa.totp-start',
  ConfirmTotpEnrollment = 'identity.mfa.totp-confirm',
  RemoveTotp = 'identity.mfa.totp-remove',
  RegenerateRecoveryCodes = 'identity.mfa.recovery-codes',
  StartMfaRecovery = 'identity.auth.mfa-recovery-start',
  ConfirmMfaRecovery = 'identity.auth.mfa-recovery-confirm',
  PasskeySignInOptions = 'identity.auth.passkey-options',
  PasskeySignInVerify = 'identity.auth.passkey-verify',
  PasskeyMfaOptions = 'identity.auth.mfa-passkey-options',
  PasskeyMfaVerify = 'identity.auth.mfa-passkey-verify',
  PasskeyStepUpOptions = 'identity.step-up.passkey-options',
  PasskeyStepUpVerify = 'identity.step-up.passkey-verify',
  ListPasskeys = 'identity.passkeys.list',
  PasskeyRegistrationOptions = 'identity.passkeys.registration-options',
  RegisterPasskey = 'identity.passkeys.register',
  RemovePasskey = 'identity.passkeys.remove',
  SwitchTenant = 'identity.sessions.switch-tenant',
  CreateTenant = 'identity.tenants.create',
  GetTenant = 'identity.tenant.get',
  UpdateTenant = 'identity.tenant.update',
  ListMyTenants = 'identity.me.tenants',
  ListMembers = 'identity.members.list',
  RemoveMember = 'identity.members.remove',
  SetMemberGroups = 'identity.members.set-groups',
  ListGroups = 'identity.groups.list',
  CreateGroup = 'identity.groups.create',
  UpdateGroup = 'identity.groups.update',
  DeleteGroup = 'identity.groups.delete',
  SetGroupRoles = 'identity.groups.set-roles',
  ListRoles = 'identity.roles.list',
  CreateRole = 'identity.roles.create',
  UpdateRole = 'identity.roles.update',
  DeleteRole = 'identity.roles.delete',
  InviteUser = 'identity.invitations.create',
  ListInvitations = 'identity.invitations.list',
  RevokeInvitation = 'identity.invitations.revoke',
  AcceptInvitation = 'identity.invitations.accept',
  ListServiceAccounts = 'identity.service-accounts.list',
  CreateServiceAccount = 'identity.service-accounts.create',
  UpdateServiceAccount = 'identity.service-accounts.update',
  DeleteServiceAccount = 'identity.service-accounts.delete',
  ListApiKeys = 'identity.api-keys.list',
  CreateApiKey = 'identity.api-keys.create',
  RotateApiKey = 'identity.api-keys.rotate',
  RevokeApiKey = 'identity.api-keys.revoke',
  StartAccountDeletion = 'identity.me.deletion',
  GetSaga = 'identity.sagas.get',
}

/** Ids of the internal calls of identity. */
export enum IdentityCall {
  RevokeUserSessions = 'identity.sessions.revoke-for-user.v1',
  GetUserAccess = 'identity.users.get-access.v1',
  SuspendUser = 'identity.users.suspend.v1',
  ReactivateUser = 'identity.users.reactivate.v1',
  GetUserProfile = 'identity.users.get-profile.v1',
  CreateTenant = 'identity.tenants.create.v1',
  DiscardTenant = 'identity.tenants.discard.v1',
  SuspendTenant = 'identity.tenants.suspend.v1',
  ReactivateTenant = 'identity.tenants.reactivate.v1',
  AuthenticateApiKey = 'identity.api-keys.authenticate.v1',
  ActivateTenant = 'identity.tenants.activate.v1',
  EraseUser = 'identity.users.erase.v1',
  RestoreUser = 'identity.users.restore.v1',
  ListPushTargets = 'identity.devices.list-push-targets.v1',
  ListMembersByPermission = 'identity.members.list-by-permission.v1',
  TenantMoveSync = 'identity.tenant-move.sync.v1',
  TenantMoveFinalize = 'identity.tenant-move.finalize.v1',
  TenantMoveAbort = 'identity.tenant-move.abort.v1',
  TenantMoveSwitch = 'identity.tenant-move.switch.v1',
  TenantMoveCleanup = 'identity.tenant-move.cleanup.v1',
  FinishTenantMove = 'identity.tenant-moves.finish.v1',
}

/** CloudEvents types of the events identity publishes. */
export enum IdentityEvent {
  SessionRevoked = 'identity.session.revoked.v1',
  TokensRevoked = 'identity.tokens.revoked.v1',
  UserRegistered = 'identity.user.registered.v1',
  UserSuspended = 'identity.user.suspended.v1',
  UserReactivated = 'identity.user.reactivated.v1',
  UserEmailChanged = 'identity.user.email-changed.v1',
  DeviceRegistered = 'identity.device.registered.v1',
  DeviceRemoved = 'identity.device.removed.v1',
  TenantCreated = 'identity.tenant.created.v1',
  TenantSuspended = 'identity.tenant.suspended.v1',
  TenantReactivated = 'identity.tenant.reactivated.v1',
  MembershipChanged = 'identity.membership.changed.v1',
  PermissionsChanged = 'identity.permissions.changed.v1',
  ApiKeyCreated = 'identity.api-key.created.v1',
  ApiKeyRevoked = 'identity.api-key.revoked.v1',
  SecurityAlertRaised = 'identity.security-alert.raised.v1',
  UserErased = 'identity.user.erased.v1',
}

/** CloudEvents types of the commands identity sends to itself. */
export enum IdentityCommand {
  SendPasswordReset = 'identity.password-reset.send.v1',
}

/** Topics where identity publishes its events. */
export enum IdentityTopic {
  Events = 'identity-events',
}

/** Queues identity consumes. */
export enum IdentityQueue {
  AccessProjection = 'identity-access-projection',
  AuthState = 'identity-auth-state',
  Billing = 'identity-billing',
  PasswordResets = 'identity-password-resets',
}

/** Sagas identity orchestrates. */
export enum IdentitySaga {
  TenantOnboarding = 'identity.tenant-onboarding',
  DeleteAccount = 'identity.delete-account',
  MoveTenant = 'identity.move-tenant',
}

/** Status of an identity saga as whoever started it sees it. It repeats the values of the saga engine. */
export enum IdentitySagaStatus {
  Running = 'running',
  Suspended = 'suspended',
  Compensating = 'compensating',
  Completed = 'completed',
  Compensated = 'compensated',
  CompensationFailed = 'compensation_failed',
  RequiresIntervention = 'requires_intervention',
}

/**
 * Names of the billing messages identity consumes or sends, and the code of the
 * quota identity answers when adding a member. They are repeated here because
 * billing already imports identity and a contract cannot import whoever imports
 * it; `contracts-export` checks that the messages exist.
 */
export enum BillingReference {
  Topic = 'billing-events',
  SubscriptionSuspended = 'billing.subscription.suspended.v1',
  SubscriptionReactivated = 'billing.subscription.reactivated.v1',
  EntitlementsChanged = 'billing.entitlements.changed.v1',
  RecordUsage = 'billing.usage.record.v1',
  QuotaExceeded = 'BILLING.QUOTA.EXCEEDED',
}
