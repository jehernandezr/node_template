/// Push registration port of this device: the key browsers subscribe with
/// and where the device token is saved. `ApiPushDevices` implements it over
/// the API and `FakePushDevices` in tests and in the demo mode.
abstract interface class PushDevices {
  /// The VAPID public key browsers subscribe with, or null when push does
  /// not reach browsers.
  Future<String?> webPushKey();

  /// Saves [pushToken] as the push token of the device of the session.
  Future<void> register(String pushToken);
}
