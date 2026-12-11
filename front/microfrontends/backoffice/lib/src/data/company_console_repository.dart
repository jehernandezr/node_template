import 'package:shell_core/shell_core.dart';

import '../shared/types/backoffice_types.dart';

/// Read access to the company console of the backoffice API.
///
/// One instance per identity: the [MicrofrontendScope] creates it and calls
/// [dispose] when the identity changes.
abstract interface class CompanyConsoleRepository implements ScopedResource {
  /// Placements, unsettled sagas and billing of the company [tenantId], with
  /// the panels the operator's role cannot see left null.
  Future<CompanyConsole> console(String tenantId);
}
