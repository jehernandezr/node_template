import 'dart:convert';
import 'dart:math';

import 'package:auth/auth.dart';
import 'package:contracts/contracts.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:test_utils/test_utils.dart';

void main() {
  group(DeviceSigner, () {
    test('signs nothing before the device has an id', () async {
      final signer = DeviceSigner(FakeDeviceKeyPort());

      expect(await signer.sign('identity.device-approvals.pull'), isNull);
    });

    test('signs the action, the device, the time, the nonce and the bound '
        'values', () async {
      final keys = FakeDeviceKeyPort()..rememberedId = 'dv1_device';
      final signer = DeviceSigner(
        keys,
        clock: () => DateTime.utc(2026, 12, 29, 10, 0, 0, 123, 456),
        random: Random(1),
      );

      final fields = (await signer.sign('identity.device-approvals.deny', [
        'challenge-1',
      ]))!;

      expect(fields.deviceId, 'dv1_device');
      expect(fields.timestamp, DateTime.utc(2026, 12, 29, 10, 0, 0, 123));
      expect(fields.nonce, hasLength(24));
      final signed = base64Url.decode(base64Url.normalize(fields.signature));
      final message = utf8.decode([for (final byte in signed) byte ^ 0xFF]);
      expect(
        message,
        'identity.device-approvals.deny\ndv1_device\n'
        '2026-12-29T10:00:00.123Z\n${fields.nonce}\nchallenge-1',
      );
      expect(DeviceSignatureFieldsSchema.validate(fields.toJson()), isEmpty);
    });
  });
}
