import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:mf_notifications/src/data/api_push_devices.dart';
import 'package:test_utils/test_utils.dart';

void main() {
  group(ApiPushDevices, () {
    test('reads the web push key from notifications', () async {
      final transport = ScriptedTransport()
        ..json(200, {'publicKey': 'BKey'})
        ..json(200, {'publicKey': null});
      final devices = ApiPushDevices(ScriptedApi.client(transport));

      expect(await devices.webPushKey(), 'BKey');
      expect(await devices.webPushKey(), isNull);
      expect(
        transport.requests.first.uri.path,
        '/v1/notifications/push/web-key',
      );
    });

    test('saves the token on the device of the session in identity', () async {
      final transport = ScriptedTransport()..empty(204);
      final devices = ApiPushDevices(ScriptedApi.client(transport));

      await devices.register('{"endpoint":"https://push.example"}');

      final request = transport.requests.single;
      expect(request.method, 'PUT');
      expect(request.uri.path, '/v1/me/devices/current/push-token');
      expect(jsonDecode(request.body!), {
        'pushToken': '{"endpoint":"https://push.example"}',
      });
    });
  });
}
