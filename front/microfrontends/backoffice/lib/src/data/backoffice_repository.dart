import 'package:shell_core/shell_core.dart';

import '../shared/types/backoffice_types.dart';

/// The demo tenant detail: the tenant and its audit log. Only `FakeBackofficeRepository` implements it: the backoffice API
/// does not publish these operations yet.
///
/// One instance per identity: the [MicrofrontendScope] creates it and calls
/// [dispose] when the identity changes.
abstract interface class BackofficeRepository implements ScopedResource {
  /// The tenant with [id], or null when it does not exist.
  Future<Tenant?> tenant(String id);

  /// Audit entries of a tenant, most recent first.
  Future<List<AuditEntry>> tenantAudit(String tenantId);
}
