import 'push_devices.dart';

/// In-memory [PushDevices] for tests and the demo mode. The demo has no key,
/// so its push section shows push as unavailable.
final class FakePushDevices implements PushDevices {
  /// Push registration that answers [key] and keeps the saved tokens.
  FakePushDevices({this.key});

  /// Key it answers; null means push does not reach browsers.
  final String? key;

  /// Tokens saved, oldest first.
  final List<String> registered = [];

  /// When set, [register] throws it once.
  Exception? nextRegisterError;

  @override
  Future<String?> webPushKey() async => key;

  @override
  Future<void> register(String pushToken) async {
    final error = nextRegisterError;
    if (error != null) {
      nextRegisterError = null;
      throw error;
    }
    registered.add(pushToken);
  }
}
