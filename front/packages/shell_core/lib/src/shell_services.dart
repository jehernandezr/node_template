import 'package:api/api.dart';
import 'package:contracts/contracts.dart' show DeviceSignatureFields;

import 'enums.dart';
import 'user_session.dart';

/// Services that belong to one identity (user and tenant).
///
/// The runtime builds a new instance with its `servicesFactory` every time the
/// identity changes, so nothing cached from one user can reach the next one.
///
/// There is no event bus here on purpose: a lifecycle emits with
/// `ShellContext.emit` and a screen with `MicrofrontendScope.emit`, which drop
/// events once the identity rotates.
final class ShellServices {
  /// Creates the services of [session] in [mode]. [onSignOut] runs on
  /// [signOut] and [onStepUp] on [requestStepUp].
  ///
  /// Throws [ArgumentError] in [ShellMode.live] without [api]: a live shell
  /// that forgot its client must fail at startup, not show demo data.
  ShellServices({
    required this.session,
    required this.mode,
    ApiClient? api,
    this._backofficeApi,
    this.onSignOut,
    this.onStepUp,
    this.onSignDevice,
    this.onCreatePasskey,
  }) : _api = api {
    if (mode == ShellMode.live && api == null) {
      throw ArgumentError.notNull('api');
    }
  }

  /// Session of the identity these services belong to, as it was when the
  /// services were built. Screens read the live session (for example the MFA
  /// time after a step-up) with `context.can` or `AccessGate`.
  final UserSession session;

  /// Whether repositories use the API or their in-memory demo data.
  final ShellMode mode;

  final ApiClient? _api;
  final ApiClient? _backofficeApi;

  /// Callback behind [signOut]. Null means signing out does nothing.
  final Future<void> Function()? onSignOut;

  /// Callback behind [requestStepUp]. Null means there is no step-up flow and
  /// [requestStepUp] returns false.
  final Future<bool> Function()? onStepUp;

  /// Callback behind [signDeviceRequest]. Null means the platform has no
  /// device key.
  final Future<DeviceSignatureFields?> Function(
    String action,
    List<String> bound,
  )?
  onSignDevice;

  /// Callback behind [createPasskey]. Null means the platform has no passkey
  /// authenticator.
  final Future<String> Function(String optionsJson)? onCreatePasskey;

  /// Client of the API, signed with the session.
  ///
  /// Throws [StateError] in [ShellMode.demo]: a repository that asks for it
  /// there is choosing the wrong implementation.
  ApiClient get api =>
      _api ?? (throw StateError('There is no ApiClient in ${mode.name} mode'));

  /// Client of the backoffice BFF, signed with the backoffice token of the
  /// session (audience `backoffice`).
  ///
  /// Throws [StateError] when the shell has none: in [ShellMode.demo], or a
  /// live shell whose connection has no backoffice client.
  ApiClient get backofficeApi =>
      _backofficeApi ??
      (throw StateError(
        'There is no backoffice ApiClient in ${mode.name} mode',
      ));

  /// Signs the current identity out. The shell decides what that means.
  Future<void> signOut() => onSignOut?.call() ?? Future<void>.value();

  /// Asks the user for a recent second factor through the shell's step-up
  /// flow and returns whether it was verified.
  ///
  /// On success the shell has already updated `UserSession.mfaVerifiedAt`
  /// (and, with a real session, the tokens), so `AccessRule.mfa` rules pass.
  /// Returns false when the user cancels or the shell has no step-up flow.
  Future<bool> requestStepUp() => onStepUp?.call() ?? Future<bool>.value(false);

  /// Signs the request [action] of this device, covering the [bound] values,
  /// with its key. Null when the platform has no device key or the device
  /// was never registered.
  Future<DeviceSignatureFields?> signDeviceRequest(
    String action, [
    List<String> bound = const [],
  ]) => onSignDevice?.call(action, bound) ?? Future.value();

  /// Whether [createPasskey] can make a passkey on this platform.
  bool get canCreatePasskey => onCreatePasskey != null;

  /// Makes a passkey with the WebAuthn creation options [optionsJson] and
  /// returns the registration credential as JSON.
  ///
  /// Throws [UnsupportedError] when the platform has no passkey
  /// authenticator, and the authenticator's error when the user cancels.
  Future<String> createPasskey(String optionsJson) =>
      onCreatePasskey?.call(optionsJson) ??
      Future.error(UnsupportedError('This platform has no passkeys'));
}
