import 'dart:async';
import 'dart:collection';

import 'package:mf_backoffice/src/data/company_console_repository.dart';
import 'package:mf_backoffice/src/shared/enums/backoffice_enums.dart';
import 'package:mf_backoffice/src/shared/types/backoffice_types.dart';

/// Forwards every call to [_inner] and holds the answer of the next company
/// list call until the test releases it, to control the order of responses.
final class GatedCompanyConsoleRepository implements CompanyConsoleRepository {
  GatedCompanyConsoleRepository(this._inner);

  final CompanyConsoleRepository _inner;
  final Queue<Completer<void>> _gates = Queue();

  /// Holds the answer of the next company list call until the returned
  /// completer completes.
  Completer<void> holdNextList() {
    final gate = Completer<void>();
    _gates.add(gate);
    return gate;
  }

  @override
  Future<CompanyPage> companies({
    String query = '',
    TenantStatus? status,
    String? after,
  }) async {
    if (_gates.isNotEmpty) await _gates.removeFirst().future;
    return _inner.companies(query: query, status: status, after: after);
  }

  @override
  Future<TenantStatus> changeStatus(
    String tenantId,
    CompanyStatusChange change, {
    required String reason,
  }) => _inner.changeStatus(tenantId, change, reason: reason);

  @override
  Future<CompanyConsole> console(String tenantId) => _inner.console(tenantId);

  @override
  Future<SagaStatus?> interveneSaga(
    String tenantId,
    String sagaId,
    SagaManualAction action, {
    required String reason,
  }) => _inner.interveneSaga(tenantId, sagaId, action, reason: reason);

  @override
  Future<List<CompanyMoveTarget>> moveTargets(String tenantId) =>
      _inner.moveTargets(tenantId);

  @override
  Future<String> move(
    String tenantId,
    String targetGroup, {
    required String reason,
  }) => _inner.move(tenantId, targetGroup, reason: reason);

  @override
  Future<String> close(String tenantId, {required String reason}) =>
      _inner.close(tenantId, reason: reason);

  @override
  void dispose() => _inner.dispose();
}
