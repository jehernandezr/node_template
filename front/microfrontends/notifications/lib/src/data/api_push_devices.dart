import 'package:api/api.dart';
import 'package:contracts/contracts.dart' as api;

import 'push_devices.dart';

/// [PushDevices] over the API: the key comes from notifications and the
/// token goes to the device of the session in identity.
final class ApiPushDevices implements PushDevices {
  /// Push registration through [_client].
  const ApiPushDevices(this._client);

  final ApiClient _client;

  @override
  Future<String?> webPushKey() async => (await _client.send(
    api.NotificationsRoutes.getWebPushKey,
    const api.Empty(),
  )).publicKey;

  @override
  Future<void> register(String pushToken) => _client.send(
    api.IdentityRoutes.updatePushToken,
    api.PushTokenRequest(pushToken: pushToken),
  );
}
