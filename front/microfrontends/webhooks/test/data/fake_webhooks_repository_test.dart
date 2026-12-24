import 'package:contracts/contracts.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mf_webhooks/src/data/fake_webhooks_repository.dart';
import 'package:mf_webhooks/src/shared/types/endpoint_draft.dart';
import 'package:mf_webhooks/src/shared/types/endpoint_not_found_exception.dart';

import '../utils/webhooks_test_app.dart';

const _draft = EndpointDraft(
  url: ' https://hooks.example.com/new ',
  eventTypes: {WebhookEventType.fileReady, WebhookEventType.taskCreated},
  description: '  ',
);

Matcher _refusedWith(WebhooksErrorCode code) => throwsA(
  isA<ApiErrorException>().having((e) => e.problem.code, 'code', code.code),
);

void main() {
  test('holds the demo endpoints and their deliveries', () async {
    final repository = WebhooksTestApp.demo();

    final endpoints = await repository.listEndpoints();
    final deliveries = await repository.listDeliveries(
      FakeWebhooksRepository.demoActiveId,
    );

    expect(endpoints.map((e) => e.status), [
      EndpointStatus.active,
      EndpointStatus.disabled,
    ]);
    expect(deliveries.map((d) => d.status), [
      DeliveryStatus.pending,
      DeliveryStatus.failed,
      DeliveryStatus.delivered,
    ]);
  });

  test('registers an endpoint with a secret shown once', () async {
    final repository = WebhooksTestApp.demo();

    final created = await repository.createEndpoint(_draft);

    expect(created.secret, startsWith('whsec_'));
    expect(created.endpoint.url, 'https://hooks.example.com/new');
    expect(created.endpoint.eventTypes, [
      WebhookEventType.taskCreated,
      WebhookEventType.fileReady,
    ]);
    expect(created.endpoint.description, isNull);
    expect(created.endpoint.createdAt, WebhooksTestApp.now);
    expect(await repository.endpoint(created.endpoint.endpointId), isNotNull);
  });

  test('refuses an address that is not HTTPS', () async {
    final repository = WebhooksTestApp.demo();

    await expectLater(
      repository.createEndpoint(
        const EndpointDraft(
          url: 'http://hooks.example.com',
          eventTypes: {WebhookEventType.fileReady},
        ),
      ),
      _refusedWith(WebhooksErrorCode.urlNotAllowed),
    );
  });

  test('refuses an endpoint over the limit', () async {
    final repository = FakeWebhooksRepository(endpoints: const []);
    addTearDown(repository.dispose);
    for (var i = 0; i < WebhooksLimits.endpointsMax; i++) {
      await repository.createEndpoint(_draft);
    }

    await expectLater(
      repository.createEndpoint(_draft),
      _refusedWith(WebhooksErrorCode.limitReached),
    );
  });

  test('rotates the secret, enables and deletes', () async {
    final repository = WebhooksTestApp.demo();
    const id = FakeWebhooksRepository.demoDisabledId;

    final rotated = await repository.rotateSecret(id);
    final enabled = await repository.enableEndpoint(id);
    await repository.deleteEndpoint(id);

    expect(rotated.endpoint.secretRotatedAt, WebhooksTestApp.now);
    expect(enabled.status, EndpointStatus.active);
    await expectLater(
      repository.listDeliveries(id),
      throwsA(isA<EndpointNotFoundException>()),
    );
  });

  test('replays a failed delivery as pending with no attempts', () async {
    final repository = WebhooksTestApp.demo();

    final replayed = await repository.replayDelivery(
      FakeWebhooksRepository.demoActiveId,
      FakeWebhooksRepository.demoFailedDeliveryId,
    );

    expect(replayed.status, DeliveryStatus.pending);
    expect(replayed.attempts, 0);
    expect(replayed.nextAttemptAt, WebhooksTestApp.now);
    await expectLater(
      repository.replayDelivery(
        FakeWebhooksRepository.demoActiveId,
        FakeWebhooksRepository.demoFailedDeliveryId,
      ),
      _refusedWith(WebhooksErrorCode.deliveryNotFailed),
    );
  });

  test(
    'refuses a replay on a disabled endpoint or of an unknown one',
    () async {
      final repository = WebhooksTestApp.demo();

      await expectLater(
        repository.replayDelivery(
          FakeWebhooksRepository.demoDisabledId,
          FakeWebhooksRepository.demoFailedDeliveryId,
        ),
        _refusedWith(WebhooksErrorCode.endpointDisabled),
      );
      await expectLater(
        repository.replayDelivery(FakeWebhooksRepository.demoActiveId, 'nope'),
        _refusedWith(WebhooksErrorCode.deliveryNotFound),
      );
    },
  );
}
