import 'package:auth/auth.dart';

/// Outside a browser there is no WebCrypto: the sign-in does not register a
/// device.
abstract final class PlatformDeviceKey {
  /// No device key outside a browser.
  static DeviceKeyPort? create() => null;
}
