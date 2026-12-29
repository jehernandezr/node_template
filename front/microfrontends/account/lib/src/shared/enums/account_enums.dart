/// Account sections. [segment] is the route segment under `/account`; the
/// overview has none.
enum AccountSection {
  /// The account overview.
  overview(''),

  /// The open sessions.
  sessions('sessions'),

  /// The devices of the user.
  devices('devices'),

  /// Second factor and passkeys.
  security('security'),

  /// The agreements of the user.
  agreements('agreements');

  const AccountSection(this.segment);

  /// Route segment, empty for [overview].
  final String segment;
}

/// Operations of the account repository. The demo repository tags each call
/// with one so a test can make a single operation fail.
enum AccountOperation {
  /// Loading the profile.
  loadProfile,

  /// Changing the display name.
  updateName,

  /// Emailing a code to a new address.
  requestEmailChange,

  /// Confirming the new address.
  confirmEmailChange,

  /// Changing the password.
  changePassword,

  /// Listing the sessions.
  listSessions,

  /// Revoking one session.
  revokeSession,

  /// Revoking every other session.
  revokeOtherSessions,

  /// Listing the devices.
  listDevices,

  /// Withdrawing the trust of a device.
  removeDeviceTrust,

  /// Loading the security settings.
  loadSecurity,

  /// Creating the secret of an authenticator app.
  startTotpEnrollment,

  /// Activating the authenticator app.
  confirmTotpEnrollment,

  /// Removing the authenticator app.
  removeTotp,

  /// Starting the deletion of the account.
  deleteAccount,

  /// Adding a passkey.
  addPasskey,

  /// Regenerating the recovery codes.
  regenerateRecoveryCodes,

  /// Listing the pending agreements.
  listPendingAgreements,

  /// Listing the accepted agreements.
  listAcceptedAgreements,

  /// Accepting an agreement.
  acceptAgreement,

  /// Getting the download link of a stored file.
  fileLink,

  /// Emailing a code to accept an agreement.
  sendAgreementCode,

  /// Withdrawing the consent to an agreement.
  withdrawAgreement,
}

/// How an agreement is accepted.
enum AgreementMethod {
  /// A confirmation in the screen.
  click,

  /// A code emailed to the user, typed in the screen.
  code,

  /// A signature with the key of a registered device, which this screen
  /// cannot make.
  deviceSignature,
}
