import 'package:http/http.dart' as http;
import 'package:shell_core/shell_core.dart';

import 'api_notifications_repository.dart';
import 'api_push_devices.dart';
import 'fake_push_devices.dart';
import 'fake_notifications_repository.dart';
import 'notifications_repository.dart';
import 'platform_push_subscriber.dart';
import 'push_devices.dart';
import 'sse_notifications_stream.dart';

/// How the notifications repository is created for each shell mode: in
/// memory in demo, over the API and its server-sent events in live. The
/// lifecycle and the screens resolve the same binding, so they share one
/// instance, and one connection, per identity.
abstract final class NotificationsData {
  /// How the notifications repository is created in each shell mode.
  static final RepositoryBinding<NotificationsRepository> repository =
      RepositoryBinding<NotificationsRepository>(
        demo: (services) =>
            FakeNotificationsRepository(behavior: DemoBehavior()),
        live: (services) => ApiNotificationsRepository(
          client: services.api,
          stream: SseNotificationsStream(
            client: services.api,
            httpClient: http.Client(),
          ),
        ),
      );

  /// Where this device's push token is saved and the key browsers subscribe
  /// with. The demo has no key, so push shows as unavailable there.
  static final RepositoryBinding<PushDevices> pushDevices =
      RepositoryBinding<PushDevices>(
        demo: (services) => FakePushDevices(),
        live: (services) => ApiPushDevices(services.api),
      );

  /// The push subscription of the platform. Its receipts go to the API the
  /// live shell talks to.
  static final RepositoryBinding<PushSubscriber> pushSubscriber =
      RepositoryBinding<PushSubscriber>(
        demo: (services) => PlatformPushSubscriber(receiptsBase: Uri()),
        live: (services) =>
            PlatformPushSubscriber(receiptsBase: services.api.baseUri),
      );
}
