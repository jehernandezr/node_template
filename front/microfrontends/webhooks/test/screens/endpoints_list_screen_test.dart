import 'package:contracts/contracts.dart' show WebhookEventType;
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mf_webhooks/mf_webhooks.dart';
import 'package:mf_webhooks/src/data/fake_webhooks_repository.dart';
import 'package:mf_webhooks/src/screens/screens.dart';
import 'package:mf_webhooks/src/screens/widgets/secret_dialog.dart';
import 'package:mf_webhooks/src/shared/enums/webhooks_operation.dart';
import 'package:shell_core/shell_core.dart';
import 'package:test_utils/test_utils.dart';

import '../utils/scripted_webhooks_repository.dart';
import '../utils/webhooks_test_app.dart';

const _crm = 'https://hooks.example.com/crm';

void main() {
  setUpAll(() async {
    await const DeferredLibrariesPreloader().load([webhooksManifest]);
  });

  final es = WebhooksTestApp.es;

  testWidgets('shows a loading indicator while the list loads', (tester) async {
    await WebhooksTestApp.pumpScreen(
      tester,
      EndpointsListScreen(repository: ScriptedWebhooksRepository()),
    );

    expect(find.byType(CircularProgressIndicator), findsOneWidget);
  });

  testWidgets('shows each endpoint with its status and events', (tester) async {
    await WebhooksTestApp.pump(tester, WebhooksTestApp.demo());
    await tester.pumpAndSettle();

    expect(find.text(_crm), findsOneWidget);
    expect(find.text(es.statusActive), findsOneWidget);
    expect(find.text(es.statusDisabled), findsOneWidget);
    expect(find.textContaining(es.eventTaskCreated), findsOneWidget);
  });

  testWidgets('shows the empty state when there are no endpoints', (
    tester,
  ) async {
    final repository = FakeWebhooksRepository(endpoints: const []);
    addTearDown(repository.dispose);
    await WebhooksTestApp.pump(tester, repository);
    await tester.pumpAndSettle();

    expect(find.text(es.emptyTitle), findsOneWidget);
  });

  testWidgets('shows an error with retry when loading fails', (tester) async {
    final repository = FakeWebhooksRepository(
      behavior: DemoBehavior()
        ..failNext(
          const FakeFailure(),
          operation: WebhooksOperation.listEndpoints,
        ),
    );
    addTearDown(repository.dispose);
    await WebhooksTestApp.pump(tester, repository);
    await tester.pumpAndSettle();
    expect(find.text(es.loadError), findsOneWidget);

    await tester.tap(find.text('Reintentar'));
    await tester.pumpAndSettle();
    expect(find.text(_crm), findsOneWidget);
  });

  testWidgets('registers an endpoint and shows its secret once', (
    tester,
  ) async {
    await WebhooksTestApp.pump(tester, WebhooksTestApp.demo());
    await tester.pumpAndSettle();

    await tester.tap(find.text(es.addEndpoint));
    await tester.pumpAndSettle();
    await tester.enterText(
      find.byKey(const Key('endpoint-url')),
      'https://hooks.example.com/new',
    );
    await tester.tap(find.byKey(const ValueKey(WebhookEventType.fileReady)));
    await tester.tap(find.byKey(const Key('endpoint-register')));
    await tester.pumpAndSettle();

    expect(find.byType(SecretDialog), findsOneWidget);
    expect(
      tester
          .widget<SelectableText>(find.byKey(const Key('webhook-secret')))
          .data,
      startsWith('whsec_'),
    );
    await tester.tap(find.text('Cerrar'));
    await tester.pumpAndSettle();
    expect(find.text(es.endpointCreated), findsOneWidget);
    expect(find.text('https://hooks.example.com/new'), findsOneWidget);
  });

  testWidgets('the form asks for an HTTPS address and an event', (
    tester,
  ) async {
    await WebhooksTestApp.pump(tester, WebhooksTestApp.demo());
    await tester.pumpAndSettle();

    await tester.tap(find.text(es.addEndpoint));
    await tester.pumpAndSettle();
    await tester.enterText(
      find.byKey(const Key('endpoint-url')),
      'http://hooks.example.com',
    );
    await tester.tap(find.byKey(const Key('endpoint-register')));
    await tester.pumpAndSettle();

    expect(find.text(es.urlInvalid), findsOneWidget);
    expect(find.text(es.eventsRequired), findsOneWidget);
    expect(find.byType(SecretDialog), findsNothing);
  });

  testWidgets('tapping an endpoint opens its detail', (tester) async {
    await WebhooksTestApp.pump(tester, WebhooksTestApp.demo());
    await tester.pumpAndSettle();

    await tester.tap(find.text(_crm));
    await tester.pumpAndSettle();

    expect(find.byType(EndpointDetailScreen), findsOneWidget);
  });

  testWidgets('lays out at compact and wide widths', (tester) async {
    final app = WebhooksTestApp().wrap(
      WebhooksTestApp.scopeWith(WebhooksTestApp.demo()),
    );

    await pumpAtWidths(
      tester,
      app,
      widths: const [320, 1280],
      check: (width) async {
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull, reason: 'width $width');
      },
    );
  });

  testWidgets('is accessible', (tester) async {
    await WebhooksTestApp.pump(tester, WebhooksTestApp.demo());
    await tester.pumpAndSettle();

    await expectAccessible(tester);
  });

  testWidgets('does not throw at twice the text scale', (tester) async {
    final app = WebhooksTestApp().wrap(
      WebhooksTestApp.scopeWith(WebhooksTestApp.demo()),
    );

    await pumpAtTextScale(tester, app);
    await tester.pumpAndSettle();

    expect(tester.takeException(), isNull);
  });
}
