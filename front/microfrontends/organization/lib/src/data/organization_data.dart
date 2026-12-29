import 'package:shell_core/shell_core.dart';

import '../shared/constants/organization_paths.dart';
import 'api_organization_repository.dart';
import 'fake_organization_repository.dart';
import 'organization_repository.dart';

/// How the organization repository is created for each shell mode: in memory
/// in demo, over the identity API in live.
abstract final class OrganizationData {
  /// How the repository is created in each shell mode.
  static final RepositoryBinding<OrganizationRepository> repository =
      RepositoryBinding<OrganizationRepository>(
        demo: (services) => FakeOrganizationRepository(
          behavior: DemoBehavior(delay: organizationDemoDelay),
        ),
        live: (services) => ApiOrganizationRepository(client: services.api),
      );
}
