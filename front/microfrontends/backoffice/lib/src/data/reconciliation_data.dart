import 'package:shell_core/shell_core.dart';

import 'api_reconciliation_repository.dart';
import 'fake_reconciliation_repository.dart';
import 'reconciliation_repository.dart';

/// How the reconciliation repository is created: in memory in demo, over the
/// backoffice API in live.
abstract final class ReconciliationData {
  /// One repository per identity, created on first use and disposed with the
  /// scope.
  static final RepositoryBinding<ReconciliationRepository> repository =
      RepositoryBinding<ReconciliationRepository>(
        demo: (services) =>
            FakeReconciliationRepository(behavior: DemoBehavior()),
        live: (services) =>
            ApiReconciliationRepository(client: services.backofficeApi),
      );
}
