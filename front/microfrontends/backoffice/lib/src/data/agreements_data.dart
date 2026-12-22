import 'package:shell_core/shell_core.dart';

import 'agreements_repository.dart';
import 'api_agreements_repository.dart';
import 'fake_agreements_repository.dart';

/// How the agreements repository is created: in memory in demo, over the
/// backoffice API in live.
abstract final class AgreementsData {
  /// One repository per identity, created on first use and disposed with the
  /// scope.
  static final RepositoryBinding<AgreementsRepository> repository =
      RepositoryBinding<AgreementsRepository>(
        demo: (services) => FakeAgreementsRepository(behavior: DemoBehavior()),
        live: (services) =>
            ApiAgreementsRepository(client: services.backofficeApi),
      );
}
