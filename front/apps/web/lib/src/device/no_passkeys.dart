import 'package:auth/auth.dart';

/// Outside a browser there is no WebAuthn: no passkeys.
abstract final class PlatformPasskeys {
  /// No passkeys outside a browser.
  static PasskeyPort? create() => null;
}
