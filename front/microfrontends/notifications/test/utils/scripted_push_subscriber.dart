import 'package:mf_notifications/src/data/push_subscriber.dart';

/// [PushSubscriber] whose answers a test sets: supported or not, an existing
/// token and the token a subscription returns (null stands for a refusal).
final class ScriptedPushSubscriber implements PushSubscriber {
  /// Subscriber with the given answers.
  ScriptedPushSubscriber({
    this.supported = true,
    this.existing,
    this.granted = 'subscription-token',
  });

  @override
  final bool supported;

  /// Token [current] answers.
  final String? existing;

  /// Token [subscribe] answers; null means the person refused.
  final String? granted;

  /// Keys [subscribe] was called with.
  final List<String> subscribedWith = [];

  @override
  Future<String?> current() async => existing;

  @override
  Future<String?> subscribe(String webPushKey) async {
    subscribedWith.add(webPushKey);
    return granted;
  }
}
