import 'package:contracts/contracts.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mf_webhooks/src/data/api_webhooks_repository.dart';
import 'package:mf_webhooks/src/shared/types/endpoint_draft.dart';
import 'package:mf_webhooks/src/shared/types/endpoint_not_found_exception.dart';
import 'package:test_utils/test_utils.dart';

const _endpointId = '0193f1c2-0000-7000-8000-000000000001';
const _otherId = '0193f1c2-0000-7000-8000-000000000002';
const _deliveryId = '0193f1c2-0000-7000-8000-000000000003';

Map<String, Object?> _endpoint({String id = _endpointId}) => {
  'endpointId': id,
  'url': 'https://hooks.example.com/crm',
  'eventTypes': ['task.created'],
  'description': null,
  'status': 'active',
  'createdAt': '2026-11-20T10:00:00.000Z',
  'secretRotatedAt': '2026-11-20T10:00:00.000Z',
};

Map<String, Object?> _delivery({String status = 'pending'}) => {
  'deliveryId': _deliveryId,
  'eventType': 'task.created',
  'status': status,
  'attempts': 0,
  'createdAt': '2026-11-20T10:00:00.000Z',
  'lastAttemptAt': null,
  'nextAttemptAt': '2026-11-20T10:00:00.000Z',
  'lastResponseStatus': null,
  'lastError': null,
};

void main() {
  late ScriptedTransport transport;
  late ApiWebhooksRepository repository;

  setUp(() {
    transport = ScriptedTransport();
    repository = ApiWebhooksRepository(client: ScriptedApi.client(transport));
  });

  tearDown(() => repository.dispose());

  test('lists the endpoints', () async {
    transport.json(200, {
      'endpoints': [_endpoint()],
    });

    final endpoints = await repository.listEndpoints();

    expect(endpoints.single.endpointId, _endpointId);
    expect(transport.requests.single.uri.path, '/v1/webhooks/endpoints');
  });

  test(
    'finds one endpoint in the list, or throws when it is not there',
    () async {
      transport
        ..json(200, {
          'endpoints': [_endpoint(), _endpoint(id: _otherId)],
        })
        ..json(200, {'endpoints': <Object>[]});

      final found = await repository.endpoint(_otherId);

      expect(found.endpointId, _otherId);
      await expectLater(
        repository.endpoint(_otherId),
        throwsA(isA<EndpointNotFoundException>()),
      );
    },
  );

  test('registers an endpoint with the events in contract order', () async {
    transport.json(201, {'endpoint': _endpoint(), 'secret': 'whsec_test'});

    final created = await repository.createEndpoint(
      const EndpointDraft(
        url: ' https://hooks.example.com/crm ',
        eventTypes: {WebhookEventType.fileReady, WebhookEventType.taskCreated},
        description: ' CRM ',
      ),
    );

    expect(created.secret, 'whsec_test');
    expect(transport.requests.single.method, 'POST');
    expect(transport.bodyOf(0), {
      'url': 'https://hooks.example.com/crm',
      'eventTypes': ['task.created', 'file.ready'],
      'description': 'CRM',
    });
  });

  test('tells the screens after each endpoint write', () async {
    final changes = <void>[];
    final subscription = repository.changes().listen(changes.add);
    transport
      ..json(200, _endpoint())
      ..empty(204);

    await repository.enableEndpoint(_endpointId);
    await repository.deleteEndpoint(_endpointId);
    await pumpEventQueue();

    expect(changes, hasLength(2));
    await subscription.cancel();
  });

  test('sends a blank description as null', () async {
    transport.json(201, {'endpoint': _endpoint(), 'secret': 'whsec_test'});

    await repository.createEndpoint(
      const EndpointDraft(
        url: 'https://hooks.example.com/crm',
        eventTypes: {WebhookEventType.taskCreated},
        description: ' ',
      ),
    );

    expect(transport.bodyOf(0), containsPair('description', null));
  });

  test('rotates, enables and deletes on the endpoint path', () async {
    transport
      ..json(200, {'endpoint': _endpoint(), 'secret': 'whsec_new'})
      ..json(200, _endpoint())
      ..empty(204);

    await repository.rotateSecret(_endpointId);
    await repository.enableEndpoint(_endpointId);
    await repository.deleteEndpoint(_endpointId);

    expect(
      [
        for (final request in transport.requests)
          '${request.method} ${request.uri.path}',
      ],
      [
        'POST /v1/webhooks/endpoints/$_endpointId/secret',
        'POST /v1/webhooks/endpoints/$_endpointId/enable',
        'DELETE /v1/webhooks/endpoints/$_endpointId',
      ],
    );
  });

  test('lists deliveries and replays one', () async {
    transport
      ..json(200, {
        'deliveries': [_delivery(status: 'failed')],
      })
      ..json(200, _delivery());

    final deliveries = await repository.listDeliveries(_endpointId);
    final replayed = await repository.replayDelivery(_endpointId, _deliveryId);

    expect(deliveries.single.status, DeliveryStatus.failed);
    expect(replayed.status, DeliveryStatus.pending);
    expect(
      transport.requests.last.uri.path,
      '/v1/webhooks/endpoints/$_endpointId/deliveries/$_deliveryId/replay',
    );
  });

  test(
    'an endpoint the API does not find is an EndpointNotFoundException',
    () async {
      transport.problem(
        ProblemFixtures.withCode(
          WebhooksErrorCode.endpointNotFound.code,
          status: 404,
        ),
      );

      await expectLater(
        repository.enableEndpoint(_endpointId),
        throwsA(
          isA<EndpointNotFoundException>().having(
            (e) => e.endpointId,
            'endpointId',
            _endpointId,
          ),
        ),
      );
    },
  );

  test('any other problem reaches the caller as it came', () async {
    transport.problem(
      ProblemFixtures.withCode(
        WebhooksErrorCode.deliveryNotFailed.code,
        status: 409,
      ),
    );

    await expectLater(
      repository.replayDelivery(_endpointId, _deliveryId),
      throwsA(
        isA<ApiErrorException>().having(
          (e) => e.problem.code,
          'code',
          WebhooksErrorCode.deliveryNotFailed.code,
        ),
      ),
    );
  });

  test('a malformed id never reaches the network', () async {
    await expectLater(
      repository.rotateSecret('not-a-uuid'),
      throwsA(isA<ContractViolationException>()),
    );
    expect(transport.requests, isEmpty);
  });
}
