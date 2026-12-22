import 'push_subscriber.dart';

/// [PushSubscriber] of a platform without a push adapter yet: push stays
/// unavailable.
final class PlatformPushSubscriber implements PushSubscriber {
  /// Subscriber that never subscribes; [receiptsBase] is unused.
  const PlatformPushSubscriber({required Uri receiptsBase});

  @override
  bool get supported => false;

  @override
  Future<String?> current() async => null;

  @override
  Future<String?> subscribe(String webPushKey) async => null;
}
