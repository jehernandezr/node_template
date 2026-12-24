import 'package:contracts/contracts.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mf_webhooks/src/data/fake_webhooks_repository.dart';
import 'package:mf_webhooks/src/screens/endpoints_list_controller.dart';
import 'package:mf_webhooks/src/shared/enums/webhooks_operation.dart';
import 'package:mf_webhooks/src/shared/types/endpoint_draft.dart';
import 'package:shell_core/shell_core.dart';
import 'package:test_utils/test_utils.dart';
import 'package:ui/ui.dart';

import '../utils/scripted_webhooks_repository.dart';
import '../utils/webhooks_test_app.dart';

const _draft = EndpointDraft(
  url: 'https://hooks.example.com/new',
  eventTypes: {WebhookEventType.taskDeleted},
);

void main() {
  test('starts loading and then holds the endpoints', () async {
    final repository = ScriptedWebhooksRepository();
    final controller = EndpointsListController(repository);
    addTearDown(controller.dispose);

    final started = controller.start();
    expect(controller.endpoints, isA<AsyncLoading<List<EndpointView>>>());
    repository.lists.single.complete(const []);
    await started;

    expect(controller.endpoints, isA<AsyncData<List<EndpointView>>>());
  });

  test('registers an endpoint, returns its secret and reloads', () async {
    final repository = WebhooksTestApp.demo();
    final controller = EndpointsListController(repository);
    addTearDown(controller.dispose);
    await controller.start();

    final result = await controller.create(_draft);
    await pumpEventQueue();

    expect(
      result,
      isA<ActionSucceeded<EndpointSecretView>>().having(
        (r) => r.value.secret,
        'secret',
        startsWith('whsec_'),
      ),
    );
    expect(
      controller.endpoints.valueOrNull?.map((e) => e.url),
      contains('https://hooks.example.com/new'),
    );
  });

  test('a refused endpoint fails and leaves the list as it was', () async {
    final repository = FakeWebhooksRepository(
      behavior: DemoBehavior()
        ..failNext(
          const FakeFailure(),
          operation: WebhooksOperation.createEndpoint,
        ),
    );
    addTearDown(repository.dispose);
    final controller = EndpointsListController(repository);
    addTearDown(controller.dispose);
    await controller.start();

    final result = await controller.create(_draft);

    expect(result, isA<ActionFailed<EndpointSecretView>>());
    expect(controller.endpoints.valueOrNull, hasLength(2));
  });
}
