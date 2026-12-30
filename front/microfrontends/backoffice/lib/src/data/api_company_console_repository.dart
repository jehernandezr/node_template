import 'package:api/api.dart';
import 'package:contracts/contracts.dart' as api;

import '../shared/enums/backoffice_enums.dart';
import '../shared/types/backoffice_types.dart';
import 'company_console_mapper.dart';
import 'company_console_repository.dart';

/// [CompanyConsoleRepository] over the backoffice API, with the generated
/// [api.BackofficeApiRoutes] and an [ApiClient] that carries the backoffice
/// token. Problems reach the caller as [api.ApiErrorException].
final class ApiCompanyConsoleRepository implements CompanyConsoleRepository {
  /// Repository over the backoffice API through [_client].
  ApiCompanyConsoleRepository({required this._client});

  final ApiClient _client;

  @override
  Future<CompanyPage> companies({
    String query = '',
    TenantStatus? status,
    String? after,
  }) async => CompanyConsoleMapper.page(
    await _client.send(
      api.BackofficeApiRoutes.listCompanies,
      api.ListCompaniesRequest(
        q: query.isEmpty ? null : query,
        status: status == null ? null : CompanyConsoleMapper.lifecycle(status),
        after: after,
      ),
    ),
  );

  @override
  Future<TenantStatus> changeStatus(
    String tenantId,
    CompanyStatusChange change, {
    required String reason,
  }) async {
    final request = api.ChangeCompanyStatusRequest(
      tenantId: tenantId,
      reason: reason,
    );
    final result = await switch (change) {
      CompanyStatusChange.suspend => _client.send(
        api.BackofficeApiRoutes.suspendCompany,
        request,
      ),
      CompanyStatusChange.reactivate => _client.send(
        api.BackofficeApiRoutes.reactivateCompany,
        request,
      ),
    };
    return CompanyConsoleMapper.status(result.status);
  }

  @override
  Future<CompanyConsole> console(String tenantId) async =>
      CompanyConsoleMapper.console(
        await _client.send(
          api.BackofficeApiRoutes.getCompanyConsole,
          api.GetCompanyConsoleRequest(tenantId: tenantId),
        ),
      );

  @override
  Future<SagaStatus?> interveneSaga(
    String tenantId,
    String sagaId,
    SagaManualAction action, {
    required String reason,
  }) async {
    final result = await _client.send(
      api.BackofficeApiRoutes.interveneCompanySaga,
      api.InterveneCompanySagaRequest(
        tenantId: tenantId,
        sagaId: sagaId,
        intervention: CompanyConsoleMapper.intervention(action),
        reason: reason,
      ),
    );
    return CompanyConsoleMapper.interventionStatus(result.status);
  }

  @override
  Future<List<CompanyMoveTarget>> moveTargets(String tenantId) async {
    final result = await _client.send(
      api.BackofficeApiRoutes.listCompanyMoveTargets,
      api.ListCompanyMoveTargetsRequest(tenantId: tenantId),
    );
    return [
      for (final target in result.targets)
        CompanyMoveTarget(group: target.group, region: target.region),
    ];
  }

  @override
  Future<String> move(
    String tenantId,
    String targetGroup, {
    required String reason,
  }) async {
    final result = await _client.send(
      api.BackofficeApiRoutes.moveCompany,
      api.MoveCompanyRequest(
        tenantId: tenantId,
        targetGroup: targetGroup,
        reason: reason,
      ),
    );
    return result.sagaId;
  }

  @override
  Future<String> close(String tenantId, {required String reason}) async {
    final result = await _client.send(
      api.BackofficeApiRoutes.deleteCompany,
      api.DeleteCompanyRequest(tenantId: tenantId, reason: reason),
    );
    return result.sagaId;
  }

  @override
  void dispose() {}
}
