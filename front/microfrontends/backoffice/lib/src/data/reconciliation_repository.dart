import 'package:shell_core/shell_core.dart';

import '../shared/types/backoffice_types.dart';

/// The reconciliation exceptions of the services that reconcile, worked
/// through the backoffice API.
///
/// One instance per identity: the [MicrofrontendScope] creates it and calls
/// [dispose] when the identity changes.
abstract interface class ReconciliationRepository implements ScopedResource {
  /// The open exceptions of every service that reconciles.
  Future<List<ServiceReconciliationSummary>> exceptions();

  /// Gives the exception [exceptionId] of [service] to [ownerId]. False when
  /// it does not exist or is no longer open.
  Future<bool> assign(String service, String exceptionId, String ownerId);

  /// Closes the exception [exceptionId] of [service] with the operator's
  /// [resolution]. False when it does not exist or is no longer open.
  Future<bool> resolve(String service, String exceptionId, String resolution);
}
