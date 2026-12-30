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

  /// Applies [change] to the company [tenantId] with the operator's [reason],
  /// which the API keeps in the company's audit log. Returns its status
  /// afterwards; a change that does not apply leaves it as it was.
  Future<TenantStatus> changeStatus(
    String tenantId,
    CompanyStatusChange change, {
    required String reason,
  });

  /// Placements, unsettled sagas and billing of the company [tenantId], with
  /// the panels the operator's role cannot see left null.
  Future<CompanyConsole> console(String tenantId);

  /// Applies [action] to the stopped saga [sagaId] of the company [tenantId]
  /// with the operator's [reason]. Returns the saga status afterwards, or null
  /// when this client does not know it.
  ///
  /// Throws an `ApiErrorException` with `PLATFORM.CONFLICT.VERSION_MISMATCH`
  /// when the saga no longer waits for a person.
  Future<SagaStatus?> interveneSaga(
    String tenantId,
    String sagaId,
    SagaManualAction action, {
    required String reason,
  });

  /// The shard groups the company [tenantId] can move to, without the one it
  /// lives in.
  Future<List<CompanyMoveTarget>> moveTargets(String tenantId);

  /// Starts the move of the company [tenantId] to [targetGroup] with the
  /// operator's [reason], which the API keeps in the move log. Returns the id
  /// of the saga that runs the move.
  ///
  /// Throws an `ApiErrorException` with `PLATFORM.VALIDATION.INVALID_INPUT`
  /// when the group is not a target, and with
  /// `PLATFORM.CONFLICT.VERSION_MISMATCH` when the company cannot move or is
  /// already moving.
  Future<String> move(
    String tenantId,
    String targetGroup, {
    required String reason,
  });

  /// Starts closing the suspended company [tenantId] for good with the
  /// operator's [reason]: every service erases it and billing keeps its
  /// invoices archived. Returns the id of the saga that closes it.
  ///
  /// Throws an `ApiErrorException` with `PLATFORM.CONFLICT.VERSION_MISMATCH`
  /// when the company is not suspended or its members belong to other
  /// companies.
  Future<String> close(String tenantId, {required String reason});
}
