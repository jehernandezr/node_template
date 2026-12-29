import 'package:flutter_test/flutter_test.dart';
import 'package:mf_backoffice/src/data/api_sagas_repository.dart';
import 'package:mf_backoffice/src/shared/enums/backoffice_enums.dart';
import 'package:test_utils/test_utils.dart';

const _sagaId = '0193f1c2-0000-7000-8000-0000000000a1';
const _tenantId = '0193f1c2-0000-7000-8000-0000000000b1';

Map<String, Object?> _sagaJson({
  String status = 'requires_intervention',
  String updatedAt = '2026-11-10T08:12:00.000Z',
}) => {
  'sagaId': _sagaId,
  'tenantId': _tenantId,
  'type': 'identity.tenant-onboarding',
  'status': status,
  'direction': 'forward',
  'currentStep': 1,
  'attempts': 3,
  'lastErrorCode': 'BILLING.PLAN.NOT_AVAILABLE',
  'startedAt': '2026-11-10T08:00:00.000Z',
  'updatedAt': updatedAt,
};

void main() {
  late ScriptedTransport transport;
  late ApiSagasRepository repository;

  setUp(() {
    transport = ScriptedTransport();
    repository = ApiSagasRepository(client: ScriptedApi.client(transport));
  });

  test('lists the sagas of the region filtered by status', () async {
    transport.json(200, {
      'sagas': [
        _sagaJson(),
        {..._sagaJson(status: 'running'), 'sagaId': _tenantId},
      ],
    });

    final sagas = await repository.listSagas(
      status: SagaStatus.requiresIntervention,
    );

    expect(sagas.single.id, _sagaId);
    expect(sagas.single.tenantId, _tenantId);
    expect(sagas.single.steps, isEmpty);
    expect(transport.requests.single.uri.path, '/v1/sagas');
  });

  test('reads a saga with its trace and steps', () async {
    transport.json(200, {
      ..._sagaJson(),
      'traceId': '4bf92f3577b34da6a3ce929d0e0e4736',
      'steps': [
        {
          'stepIndex': 0,
          'call': 'billing.accounts.open.v1',
          'direction': 'forward',
          'status': 'failed',
          'errorCode': 'BILLING.PLAN.NOT_AVAILABLE',
          'startedAt': '2026-11-10T08:00:00.000Z',
          'finishedAt': '2026-11-10T08:00:01.000Z',
        },
      ],
    });

    final saga = await repository.saga(_sagaId);

    expect(saga!.traceId, '4bf92f3577b34da6a3ce929d0e0e4736');
    final step = saga.steps.single;
    expect(step.order, 1);
    expect(step.operation, 'billing.accounts.open.v1');
    expect(step.status, SagaStepStatus.failed);
    expect(step.errorCode, 'BILLING.PLAN.NOT_AVAILABLE');
    expect(transport.requests.single.uri.path, '/v1/sagas/$_sagaId');
  });

  test('a saga the API does not know is null', () async {
    transport.problem(ProblemFixtures.notFound());

    expect(await repository.saga(_sagaId), isNull);
  });

  test('intervenes through the route of the saga company', () async {
    transport.json(200, {
      'sagas': [_sagaJson()],
    });
    final saga = (await repository.listSagas()).single;
    transport.json(200, {'sagaId': _sagaId, 'status': 'resolved'});

    await repository.applySagaAction(
      saga: saga,
      action: SagaManualAction.markResolved,
      reason: 'Settled by hand',
    );

    expect(
      transport.requests.last.uri.path,
      '/v1/companies/$_tenantId/sagas/$_sagaId/intervene',
    );
    expect(transport.bodyOf(1), {
      'intervention': 'resolve',
      'reason': 'Settled by hand',
    });
  });
}
