import 'package:contracts/contracts.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mf_webhooks/src/data/fake_webhooks_repository.dart';
import 'package:mf_webhooks/src/screens/endpoint_detail_controller.dart';
import 'package:mf_webhooks/src/shared/types/endpoint_detail.dart';
import 'package:mf_webhooks/src/shared/types/endpoint_not_found_exception.dart';
import 'package:ui/ui.dart';

import '../utils/scripted_webhooks_repository.dart';
import '../utils/webhooks_test_app.dart';

EndpointDetailController _controller(String endpointId) {
  final controller = EndpointDetailController(
    WebhooksTestApp.demo(),
    endpointId: endpointId,
  );
  addTearDown(controller.dispose);
  return controller;
}

void main() {
  test('loads the endpoint and then its deliveries', () async {
    final repository = ScriptedWebhooksRepository();
    final controller = EndpointDetailController(repository, endpointId: 'e-1');
    addTearDown(controller.dispose);

    final started = controller.start();
    expect(controller.detail, isA<AsyncLoading<EndpointDetail>>());
    repository.endpoints.single.complete(
      FakeWebhooksRepository.demoEndpoints(WebhooksTestApp.now).first,
    );
    await pumpEventQueue();
    repository.deliveries.single.complete(const []);
    await started;

    expect(controller.detail.valueOrNull?.deliveries, isEmpty);
  });

  test('an unknown endpoint is an error', () async {
    final controller = _controller('missing');

    await controller.start();

    expect(
      controller.detail,
      isA<AsyncError<EndpointDetail>>().having(
        (e) => e.error,
        'error',
        isA<EndpointNotFoundException>(),
      ),
    );
  });

  test('replays a failed delivery and reloads it as pending', () async {
    final controller = _controller(FakeWebhooksRepository.demoActiveId);
    await controller.start();

    final result = await controller.replay(
      FakeWebhooksRepository.demoFailedDeliveryId,
    );
    await pumpEventQueue();

    expect(result, isA<ActionSucceeded<void>>());
    expect(
      controller.detail.valueOrNull?.deliveries.map((d) => d.status),
      everyElement(isNot(DeliveryStatus.failed)),
    );
  });

  test('enables a disabled endpoint and rotates its secret', () async {
    final controller = _controller(FakeWebhooksRepository.demoDisabledId);
    await controller.start();

    final enabled = await controller.enable();
    final rotated = await controller.rotateSecret();
    await pumpEventQueue();

    expect(enabled, isA<ActionSucceeded<void>>());
    expect(rotated, isA<ActionSucceeded<EndpointSecretView>>());
    expect(
      controller.detail.valueOrNull?.endpoint.status,
      EndpointStatus.active,
    );
  });

  test('deletes the endpoint', () async {
    final controller = _controller(FakeWebhooksRepository.demoActiveId);
    await controller.start();

    expect(await controller.delete(), isA<ActionSucceeded<void>>());
  });
}
