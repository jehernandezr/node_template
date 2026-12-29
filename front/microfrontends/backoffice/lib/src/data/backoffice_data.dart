import 'package:shell_core/shell_core.dart';

import 'api_dead_letters_repository.dart';
import 'api_sagas_repository.dart';
import 'backoffice_repository.dart';
import 'dead_letters_repository.dart';
import 'fake_backoffice_repository.dart';
import 'sagas_repository.dart';

/// How the backoffice gets its overview, tenants, queues and sagas.
abstract final class BackofficeData {
  /// The overview and the demo tenants: demo only, the backoffice API does
  /// not publish them yet.
  static final RepositoryBinding<BackofficeRepository> repository =
      RepositoryBinding<BackofficeRepository>.demoOnly(
        demo: (services) => FakeBackofficeRepository(behavior: DemoBehavior()),
      );

  /// The sagas of the region: in memory in demo, over the backoffice API in
  /// live.
  static final RepositoryBinding<SagasRepository> sagas =
      RepositoryBinding<SagasRepository>(
        demo: (services) => FakeBackofficeRepository(behavior: DemoBehavior()),
        live: (services) => ApiSagasRepository(client: services.backofficeApi),
      );

  /// The dead-letter queues of the region: in memory in demo, over the
  /// backoffice API in live.
  static final RepositoryBinding<DeadLettersRepository> deadLetters =
      RepositoryBinding<DeadLettersRepository>(
        demo: (services) => FakeBackofficeRepository(behavior: DemoBehavior()),
        live: (services) =>
            ApiDeadLettersRepository(client: services.backofficeApi),
      );
}
