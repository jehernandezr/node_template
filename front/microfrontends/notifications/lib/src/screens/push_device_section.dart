import 'package:material_ui/material_ui.dart';
import 'package:ui/ui.dart';

import '../data/push_devices.dart';
import '../data/push_subscriber.dart';
import '../l10n/generated/notifications_localizations.dart';
import '../shared/enums/notification_enums.dart';
import 'push_device_controller.dart';

/// The push section of the preferences: whether this device receives push
/// with the app closed, and the button that turns it on.
/// [PushDeviceController] holds the state.
class PushDeviceSection extends StatelessWidget {
  /// Section over [devices] and [subscriber].
  const PushDeviceSection({
    super.key,
    required this.devices,
    required this.subscriber,
  });

  /// Where the token is saved.
  final PushDevices devices;

  /// Push subscription of the platform.
  final PushSubscriber subscriber;

  @override
  Widget build(BuildContext context) => ControllerBuilder<PushDeviceController>(
    create: (_) =>
        PushDeviceController(devices: devices, subscriber: subscriber)..start(),
    builder: (context, controller) {
      final l10n = NotificationsLocalizations.of(context);
      final status = controller.status.valueOrNull;
      return ListTile(
        key: const ValueKey('push-device'),
        title: Text(l10n.pushDeviceTitle),
        subtitle: status == null ? null : Text(_describe(l10n, status)),
        trailing: status == PushDeviceStatus.off
            ? FilledButton(
                key: const ValueKey('push-device-enable'),
                onPressed: controller.busy
                    ? null
                    : () => _enable(context, controller),
                child: Text(l10n.pushDeviceEnable),
              )
            : null,
      );
    },
  );

  static String _describe(
    NotificationsLocalizations l10n,
    PushDeviceStatus status,
  ) => switch (status) {
    PushDeviceStatus.unavailable => l10n.pushDeviceUnavailable,
    PushDeviceStatus.off => l10n.pushDeviceOff,
    PushDeviceStatus.on => l10n.pushDeviceOn,
    PushDeviceStatus.denied => l10n.pushDeviceDenied,
  };

  static Future<void> _enable(
    BuildContext context,
    PushDeviceController controller,
  ) async {
    final failure = NotificationsLocalizations.of(context).pushDeviceError;
    final result = await controller.enable();
    if (!context.mounted) return;
    showActionResult(context, result, failure: failure);
  }
}
