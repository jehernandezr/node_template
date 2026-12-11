import 'package:shell_core/shell_core.dart';

import '../shared/enums/backoffice_enums.dart';
import '../shared/types/backoffice_types.dart';

/// Read access to the company list and the company console of the backoffice
/// API.
///
/// One instance per identity: the [MicrofrontendScope] creates it and calls
/// [dispose] when the identity changes.
abstract interface class CompanyConsoleRepository implements ScopedResource {
  /// One page of the companies of the region ordered by slug: those whose
  /// slug or name contains [query] and in [status], after the cursor [after].
  Future<CompanyPage> companies({
    String query = '',
    TenantStatus? status,
    String? after,
  });

  /// Placements, unsettled sagas and billing of the company [tenantId], with
  /// the panels the operator's role cannot see left null.
  Future<CompanyConsole> console(String tenantId);
}
