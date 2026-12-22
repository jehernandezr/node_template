/// Push subscription of the platform the app runs on: the browser's push
/// service on the web. `PlatformPushSubscriber` picks the adapter.
abstract interface class PushSubscriber {
  /// Whether this platform can receive push with the app closed.
  bool get supported;

  /// The token of the existing subscription, when the person already allowed
  /// notifications; null otherwise. Never asks for permission.
  Future<String?> current();

  /// Asks for permission and subscribes with [webPushKey]. Returns the token
  /// to save, or null when the person does not allow notifications.
  Future<String?> subscribe(String webPushKey);
}
