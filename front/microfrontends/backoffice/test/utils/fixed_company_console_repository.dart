import 'package:mf_backoffice/src/data/company_console_repository.dart';
import 'package:mf_backoffice/src/shared/types/backoffice_types.dart';

/// Company console repository that answers every tenant with [answer], or
/// throws [error] when it is set.
final class FixedCompanyConsoleRepository implements CompanyConsoleRepository {
  FixedCompanyConsoleRepository(this.answer, {this.error});

  final CompanyConsole answer;
  Object? error;
  final List<String> requested = [];

  @override
  Future<CompanyConsole> console(String tenantId) async {
    requested.add(tenantId);
    final failure = error;
    if (failure != null) throw failure;
    return answer;
  }

  @override
  void dispose() {}
}
