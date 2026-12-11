import 'package:shell_core/shell_core.dart';

import 'api_company_console_repository.dart';
import 'company_console_repository.dart';
import 'fake_company_console_repository.dart';

/// How the company console repository is created: in memory in demo, over the
/// backoffice API in live.
abstract final class CompanyConsoleData {
  /// One repository per identity, created on first use and disposed with the
  /// scope.
  static final RepositoryBinding<CompanyConsoleRepository> repository =
      RepositoryBinding<CompanyConsoleRepository>(
        demo: (services) =>
            FakeCompanyConsoleRepository(behavior: DemoBehavior()),
        live: (services) =>
            ApiCompanyConsoleRepository(client: services.backofficeApi),
      );
}
