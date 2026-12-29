import 'package:shell_core/shell_core.dart';

import '../shared/constants/assistant_constants.dart';
import 'api_assistant_repository.dart';
import 'assistant_repository.dart';
import 'fake_assistant_repository.dart';

/// How the assistant repository is created for each shell mode: scripted in
/// demo, over the tasks assistant API in live.
abstract final class AssistantData {
  /// How the assistant repository is created in each shell mode.
  static final RepositoryBinding<AssistantRepository> repository =
      RepositoryBinding<AssistantRepository>(
        demo: (services) => FakeAssistantRepository(
          behavior: DemoBehavior(delay: assistantDemoDelay),
        ),
        live: (services) => ApiAssistantRepository(client: services.api),
      );
}
