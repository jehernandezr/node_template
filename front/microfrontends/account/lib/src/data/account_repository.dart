import 'package:contracts/contracts.dart'
    show DeviceSummary, SessionSummary, TotpEnrollment;
import 'package:shell_core/shell_core.dart';

import '../shared/types/account_types.dart';

/// Access to the account data.
///
/// Every operation is served, except [addPasskey] when
/// [canRegisterPasskey] is false: it needs the platform's WebAuthn, and the
/// screen does not offer it.
abstract interface class AccountRepository implements ScopedResource {
  /// Whether [addPasskey] works here.
  bool get canRegisterPasskey;

  /// Loads the name, email and organization of the user.
  Future<AccountProfile> loadProfile();

  /// Changes the display name of the user.
  Future<void> updateName(String name);

  /// Emails a code to [email] that confirms it as the new address.
  Future<void> requestEmailChange(String email);

  /// Makes the requested address the email of the user with its emailed
  /// [code].
  Future<void> confirmEmailChange(String code);

  /// Replaces the [current] password with [next].
  Future<void> changePassword({required String current, required String next});

  /// Active sessions, the current one included.
  Future<List<SessionSummary>> listSessions();

  /// Closes a remote session.
  Future<void> revokeSession(String sessionId);

  /// Closes every session but the current one. Returns how many it closed.
  Future<int> revokeOtherSessions();

  /// Lists the devices of the user.
  Future<List<DeviceSummary>> listDevices();

  /// Withdraws the trust of a device.
  Future<void> removeDeviceTrust(String deviceId);

  /// Loads the second factor and passkeys of the user.
  Future<SecurityOverview> loadSecurity();

  /// Creates the secret of an authenticator app, active once confirmed.
  Future<TotpEnrollment> startTotpEnrollment();

  /// Activates the authenticator app with its first [code] and returns the
  /// new recovery codes.
  Future<List<String>> confirmTotpEnrollment(String code);

  /// Removes the authenticator app.
  Future<void> removeTotp();

  /// Starts the deletion of the account; its sessions end with it.
  Future<void> deleteAccount();

  /// Makes a passkey on this device and registers it as [name].
  Future<void> addPasskey(String name);

  /// Generates new recovery codes; the previous ones stop working.
  Future<List<String>> regenerateRecoveryCodes();

  /// Lists the agreements the user still has to accept.
  Future<List<Agreement>> listPendingAgreements();

  /// Lists the acceptances of the user and of the active tenant, newest
  /// first, withdrawn ones included.
  Future<List<AgreementAcceptance>> listAcceptedAgreements();

  /// Emails the user a code to accept [agreement] and returns its id.
  Future<String> sendAgreementCode(Agreement agreement);

  /// Accepts the version in force of [agreement], with the emailed [code]
  /// when its method asks for one.
  Future<void> acceptAgreement(Agreement agreement, {AgreementCode? code});

  /// Withdraws the consent of [acceptance] with immediate effect.
  Future<void> withdrawAgreement(AgreementAcceptance acceptance);

  /// A short-lived download link to the stored file [fileId], such as an
  /// agreement document or its evidence.
  Future<Uri> fileLink(String fileId);
}
