import 'package:shell_core/shell_core.dart';

import '../shared/constants/webhooks_demo.dart';
import 'api_webhooks_repository.dart';
import 'fake_webhooks_repository.dart';
import 'webhooks_repository.dart';

/// How the webhooks repository is created for each shell mode: in memory with
/// an artificial latency in demo, over the webhooks API in live.
abstract final class WebhooksData {
  /// How the webhooks repository is created in each shell mode.
  static final RepositoryBinding<WebhooksRepository> repository =
      RepositoryBinding<WebhooksRepository>(
        demo: (services) => FakeWebhooksRepository(
          behavior: DemoBehavior(delay: webhooksDemoDelay),
        ),
        live: (services) => ApiWebhooksRepository(client: services.api),
      );
}
