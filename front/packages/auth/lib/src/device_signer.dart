import 'dart:convert';
import 'dart:math';

import 'package:contracts/contracts.dart' show DeviceSignatureFields;

import 'ports.dart';

/// Signs the requests a registered device sends without a session, such as
/// pulling and denying sign-in approvals.
///
/// The signed text is `<action>\n<deviceId>\n<timestamp>\n<nonce>[\n<bound>]`,
/// the one the identity service checks with the device public key.
final class DeviceSigner {
  /// Signer over [keys], with the time of [clock] and nonces of [random].
  DeviceSigner(this._keys, {DateTime Function()? clock, Random? random})
    : _clock = clock ?? DateTime.now,
      _random = random ?? Random.secure();

  /// Random bytes of each nonce, which base64url makes 24 characters.
  static const int nonceBytes = 18;

  final DeviceKeyPort _keys;
  final DateTime Function() _clock;
  final Random _random;

  /// The signature fields of the request [action] covering [bound] values,
  /// or null while this device has no id from the server.
  Future<DeviceSignatureFields?> sign(
    String action, [
    List<String> bound = const [],
  ]) async {
    final deviceId = await _keys.deviceId();
    if (deviceId == null) return null;
    final timestamp = DateTime.fromMillisecondsSinceEpoch(
      _clock().millisecondsSinceEpoch,
      isUtc: true,
    );
    final nonce = _base64Url([
      for (var i = 0; i < nonceBytes; i++) _random.nextInt(256),
    ]);
    final message = [
      action,
      deviceId,
      timestamp.toIso8601String(),
      nonce,
      ...bound,
    ].join('\n');
    return DeviceSignatureFields(
      deviceId: deviceId,
      timestamp: timestamp,
      nonce: nonce,
      signature: _base64Url(await _keys.sign(utf8.encode(message))),
    );
  }

  static String _base64Url(List<int> bytes) =>
      base64Url.encode(bytes).replaceAll('=', '');
}
