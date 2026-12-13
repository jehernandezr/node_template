import 'package:mf_backoffice/src/data/company_console_repository.dart';
import 'package:mf_backoffice/src/shared/enums/backoffice_enums.dart';
import 'package:mf_backoffice/src/shared/types/backoffice_types.dart';

/// Company console repository that answers every tenant with [answer], or
/// throws [error] when it is set.
final class FixedCompanyConsoleRepository implements CompanyConsoleRepository {
  FixedCompanyConsoleRepository(this.answer, {this.error});

  final CompanyConsole answer;
  Object? error;
  final List<String> requested = [];
  final List<(String, CompanyStatusChange, String)> statusChanges = [];
  final List<(String, String, SagaManualAction, String)> interventions = [];

  @override
  Future<TenantStatus> changeStatus(
    String tenantId,
    CompanyStatusChange change, {
    required String reason,
  }) async {
    statusChanges.add((tenantId, change, reason));
    final failure = error;
    if (failure != null) throw failure;
    return switch (change) {
      CompanyStatusChange.suspend => TenantStatus.suspended,
      CompanyStatusChange.reactivate => TenantStatus.active,
    };
  }

  @override
  Future<CompanyPage> companies({
    String query = '',
    TenantStatus? status,
    String? after,
  }) async => const CompanyPage(items: [], nextCursor: null, partial: false);

  @override
  Future<CompanyConsole> console(String tenantId) async {
    requested.add(tenantId);
    final failure = error;
    if (failure != null) throw failure;
    return answer;
  }

  @override
  Future<SagaStatus?> interveneSaga(
    String tenantId,
    String sagaId,
    SagaManualAction action, {
    required String reason,
  }) async {
    interventions.add((tenantId, sagaId, action, reason));
    final failure = error;
    if (failure != null) throw failure;
    return switch (action) {
      SagaManualAction.retryStep => SagaStatus.running,
      SagaManualAction.forceCompensation => SagaStatus.compensating,
      SagaManualAction.markResolved => SagaStatus.resolved,
    };
  }

  @override
  void dispose() {}
}
