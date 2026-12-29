import 'package:api/api.dart';
import 'package:contracts/contracts.dart' as api;

import '../shared/enums/backoffice_enums.dart';
import '../shared/types/backoffice_types.dart';
import 'company_console_mapper.dart';
import 'sagas_repository.dart';

/// [SagasRepository] over the backoffice API: the unfinished sagas of the
/// region, one saga with its steps, and the company route that intervenes in
/// one. A saga with a status this client does not know is left out, and so
/// is a step with a direction or status it does not know.
final class ApiSagasRepository implements SagasRepository {
  /// Repository over the backoffice API through [_client].
  ApiSagasRepository({required this._client});

  final ApiClient _client;

  static const Map<api.SagaStepStatus, SagaStepStatus> _stepStatuses = {
    api.SagaStepStatus.dispatched: SagaStepStatus.dispatched,
    api.SagaStepStatus.succeeded: SagaStepStatus.succeeded,
    api.SagaStepStatus.failed: SagaStepStatus.failed,
    api.SagaStepStatus.uncertain: SagaStepStatus.uncertain,
  };

  @override
  void dispose() {}

  @override
  Future<List<Saga>> listSagas({SagaStatus? status}) async {
    final result = await _client.send(
      api.BackofficeApiRoutes.listRegionSagas,
      const api.Empty(),
    );
    return [
      for (final source in result.sagas)
        if (CompanyConsoleMapper.sagaStatus(source.status) case final known?
            when status == null || known == status)
          Saga(
            id: source.sagaId,
            type: source.type,
            status: known,
            tenantId: source.tenantId,
            steps: const [],
            updatedAt: source.updatedAt,
          ),
    ]..sort((a, b) => b.updatedAt.compareTo(a.updatedAt));
  }

  @override
  Future<Saga?> saga(String id) async {
    final api.SagaDetail source;
    try {
      source = await _client.send(
        api.BackofficeApiRoutes.getRegionSaga,
        api.GetSagaRequest(sagaId: id),
      );
    } on api.ApiErrorException catch (error) {
      if (error.problem.code == api.PlatformErrorCode.resourceNotFound.code) {
        return null;
      }
      rethrow;
    }
    final status = CompanyConsoleMapper.sagaStatus(source.status);
    if (status == null) return null;
    return Saga(
      id: source.sagaId,
      type: source.type,
      status: status,
      tenantId: source.tenantId,
      traceId: source.traceId,
      updatedAt: source.updatedAt,
      steps: [
        for (final step in source.steps)
          if ((
                CompanyConsoleMapper.sagaDirection(step.direction),
                _stepStatuses[api.SagaStepStatus.tryParse(step.status)],
              )
              case (final direction?, final stepStatus?))
            SagaStep(
              order: step.stepIndex + 1,
              operation: step.call,
              direction: direction,
              status: stepStatus,
              errorCode: step.errorCode,
            ),
      ],
    );
  }

  @override
  Future<void> applySagaAction({
    required Saga saga,
    required SagaManualAction action,
    required String reason,
  }) async {
    final tenantId = saga.tenantId;
    if (tenantId == null) {
      throw StateError('Saga ${saga.id} has no company to act in');
    }
    await _client.send(
      api.BackofficeApiRoutes.interveneCompanySaga,
      api.InterveneCompanySagaRequest(
        tenantId: tenantId,
        sagaId: saga.id,
        intervention: CompanyConsoleMapper.intervention(action),
        reason: reason,
      ),
    );
  }
}
