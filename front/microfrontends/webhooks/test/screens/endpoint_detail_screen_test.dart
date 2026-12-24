import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mf_webhooks/mf_webhooks.dart';
import 'package:mf_webhooks/src/data/fake_webhooks_repository.dart';
import 'package:mf_webhooks/src/screens/screens.dart';
import 'package:mf_webhooks/src/screens/widgets/secret_dialog.dart';
import 'package:mf_webhooks/src/shared/constants/webhooks_paths.dart';
import 'package:test_utils/test_utils.dart';

import '../utils/scripted_webhooks_repository.dart';
import '../utils/webhooks_test_app.dart';

final _active = WebhooksPaths.detail(FakeWebhooksRepository.demoActiveId);
final _disabled = WebhooksPaths.detail(FakeWebhooksRepository.demoDisabledId);

void main() {
  setUpAll(() async {
    await const DeferredLibrariesPreloader().load([webhooksManifest]);
  });

  final es = WebhooksTestApp.es;

  testWidgets('shows a loading indicator while the endpoint loads', (
    tester,
  ) async {
    await WebhooksTestApp.pumpScreen(
      tester,
      EndpointDetailScreen(
        repository: ScriptedWebhooksRepository(),
        endpointId: FakeWebhooksRepository.demoActiveId,
      ),
    );

    expect(find.byType(CircularProgressIndicator), findsOneWidget);
  });

  testWidgets('shows the endpoint and its deliveries', (tester) async {
    WebhooksTestApp.tallView(tester);
    await WebhooksTestApp.pump(
      tester,
      WebhooksTestApp.demo(),
      location: _active,
    );
    await tester.pumpAndSettle();

    expect(find.text('https://hooks.example.com/crm'), findsOneWidget);
    expect(find.text(es.deliveryPending), findsOneWidget);
    expect(find.text(es.deliveryFailed), findsOneWidget);
    expect(find.text(es.deliveryDelivered), findsOneWidget);
    expect(find.textContaining(es.responseLabel(503)), findsOneWidget);
  });

  testWidgets('sends a failed delivery again', (tester) async {
    WebhooksTestApp.tallView(tester);
    await WebhooksTestApp.pump(
      tester,
      WebhooksTestApp.demo(),
      location: _active,
    );
    await tester.pumpAndSettle();

    await tester.tap(find.text(es.replay));
    await tester.pumpAndSettle();

    expect(find.text(es.deliveryReplayed), findsOneWidget);
    expect(find.text(es.replay), findsNothing);
    expect(find.text(es.deliveryPending), findsNWidgets(2));
  });

  testWidgets('a disabled endpoint explains why and can be enabled', (
    tester,
  ) async {
    await WebhooksTestApp.pump(
      tester,
      WebhooksTestApp.demo(),
      location: _disabled,
    );
    await tester.pumpAndSettle();
    expect(find.text(es.disabledNotice), findsOneWidget);
    expect(find.text(es.deliveriesEmpty), findsOneWidget);

    await tester.tap(find.text(es.enable));
    await tester.pumpAndSettle();

    expect(find.text(es.endpointEnabled), findsOneWidget);
    expect(find.text(es.disabledNotice), findsNothing);
    expect(find.text(es.statusActive), findsOneWidget);
  });

  testWidgets('rotating the secret asks first and then shows it', (
    tester,
  ) async {
    await WebhooksTestApp.pump(
      tester,
      WebhooksTestApp.demo(),
      location: _active,
    );
    await tester.pumpAndSettle();

    await tester.tap(find.text(es.rotateSecret));
    await tester.pumpAndSettle();
    expect(find.text(es.rotateConfirmTitle), findsOneWidget);
    await tester.tap(find.byKey(const Key('confirm-action')));
    await tester.pumpAndSettle();

    expect(find.byType(SecretDialog), findsOneWidget);
  });

  testWidgets('cancelling the delete keeps the endpoint', (tester) async {
    await WebhooksTestApp.pump(
      tester,
      WebhooksTestApp.demo(),
      location: _active,
    );
    await tester.pumpAndSettle();

    await tester.tap(find.text(es.delete));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Cancelar'));
    await tester.pumpAndSettle();

    expect(find.byType(EndpointDetailScreen), findsOneWidget);
  });

  testWidgets('deleting the endpoint returns to the list without it', (
    tester,
  ) async {
    await WebhooksTestApp.pump(
      tester,
      WebhooksTestApp.demo(),
      location: _active,
    );
    await tester.pumpAndSettle();

    await tester.tap(find.text(es.delete));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('confirm-action')));
    await tester.pumpAndSettle();

    expect(find.byType(EndpointsListScreen), findsOneWidget);
    expect(find.text(es.endpointDeleted), findsOneWidget);
    expect(find.text('https://hooks.example.com/crm'), findsNothing);
  });

  testWidgets('an unknown endpoint shows an error and back goes to the list', (
    tester,
  ) async {
    await WebhooksTestApp.pump(
      tester,
      WebhooksTestApp.demo(),
      location: WebhooksPaths.detail('missing'),
    );
    await tester.pumpAndSettle();
    expect(find.text(es.loadError), findsOneWidget);

    await tester.tap(find.byType(BackButton));
    await tester.pumpAndSettle();

    expect(find.byType(EndpointsListScreen), findsOneWidget);
  });

  testWidgets('lays out at compact and wide widths', (tester) async {
    final app = WebhooksTestApp().wrap(
      WebhooksTestApp.scopeWith(WebhooksTestApp.demo()),
      location: _active,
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
    await WebhooksTestApp.pump(
      tester,
      WebhooksTestApp.demo(),
      location: _active,
    );
    await tester.pumpAndSettle();

    await expectAccessible(tester);
  });

  testWidgets('does not throw at twice the text scale', (tester) async {
    final app = WebhooksTestApp().wrap(
      WebhooksTestApp.scopeWith(WebhooksTestApp.demo()),
      location: _active,
    );

    await pumpAtTextScale(tester, app);
    await tester.pumpAndSettle();

    expect(tester.takeException(), isNull);
  });
}
