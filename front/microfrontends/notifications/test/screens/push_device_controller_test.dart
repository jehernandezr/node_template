import 'package:flutter_test/flutter_test.dart';
import 'package:mf_notifications/src/data/fake_push_devices.dart';
import 'package:mf_notifications/src/screens/push_device_controller.dart';
import 'package:mf_notifications/src/shared/enums/notification_enums.dart';
import 'package:ui/ui.dart';

import '../utils/scripted_push_subscriber.dart';

const _key = 'vapid-public-key';

Future<PushDeviceController> _started({
  required FakePushDevices devices,
  required ScriptedPushSubscriber subscriber,
}) async {
  final controller = PushDeviceController(
    devices: devices,
    subscriber: subscriber,
  );
  addTearDown(controller.dispose);
  await controller.start();
  return controller;
}

void main() {
  group(PushDeviceController, () {
    test('is unavailable on a platform without push', () async {
      final controller = await _started(
        devices: FakePushDevices(key: _key),
        subscriber: ScriptedPushSubscriber(supported: false),
      );

      expect(controller.status.valueOrNull, PushDeviceStatus.unavailable);
    });

    test(
      'is unavailable while the server does not send push to browsers',
      () async {
        final subscriber = ScriptedPushSubscriber();
        final controller = await _started(
          devices: FakePushDevices(),
          subscriber: subscriber,
        );

        expect(controller.status.valueOrNull, PushDeviceStatus.unavailable);
        expect(
          await controller.enable(),
          isA<ActionSkipped<PushDeviceStatus>>(),
        );
        expect(subscriber.subscribedWith, isEmpty);
      },
    );

    test('saves the token of an existing subscription again on load', () async {
      final devices = FakePushDevices(key: _key);
      final controller = await _started(
        devices: devices,
        subscriber: ScriptedPushSubscriber(existing: 'renewed-token'),
      );

      expect(controller.status.valueOrNull, PushDeviceStatus.on);
      expect(devices.registered, ['renewed-token']);
    });

    test('subscribes with the server key and saves the token', () async {
      final devices = FakePushDevices(key: _key);
      final subscriber = ScriptedPushSubscriber();
      final controller = await _started(
        devices: devices,
        subscriber: subscriber,
      );

      expect(controller.status.valueOrNull, PushDeviceStatus.off);
      await controller.enable();

      expect(subscriber.subscribedWith, [_key]);
      expect(devices.registered, ['subscription-token']);
      expect(controller.status.valueOrNull, PushDeviceStatus.on);
    });

    test('reports a refused permission without saving anything', () async {
      final devices = FakePushDevices(key: _key);
      final controller = await _started(
        devices: devices,
        subscriber: ScriptedPushSubscriber(granted: null),
      );

      await controller.enable();

      expect(controller.status.valueOrNull, PushDeviceStatus.denied);
      expect(devices.registered, isEmpty);
    });

    test('stays off when the token cannot be saved', () async {
      final devices = FakePushDevices(key: _key)
        ..nextRegisterError = Exception('no device in the session');
      final controller = await _started(
        devices: devices,
        subscriber: ScriptedPushSubscriber(),
      );

      final result = await controller.enable();

      expect(result, isA<ActionFailed<PushDeviceStatus>>());
      expect(controller.status.valueOrNull, PushDeviceStatus.off);
    });
  });
}
