import 'package:shell_core/shell_core.dart';

import 'api_feature_flags_repository.dart';
import 'fake_feature_flags_repository.dart';
import 'feature_flags_repository.dart';

/// How the feature flags repository is created: in memory in demo, over the
/// backoffice API in live.
abstract final class FeatureFlagsData {
  /// One repository per identity, created on first use and disposed with the
  /// scope.
  static final RepositoryBinding<FeatureFlagsRepository> repository =
      RepositoryBinding<FeatureFlagsRepository>(
        demo: (services) =>
            FakeFeatureFlagsRepository(behavior: DemoBehavior()),
        live: (services) =>
            ApiFeatureFlagsRepository(client: services.backofficeApi),
      );
}
