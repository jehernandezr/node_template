import 'package:contracts/contracts.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:i18n/i18n.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shell_host/src/pages/tenants_page.dart';
import 'package:test_utils/test_utils.dart';

import '../utils/flow_harness.dart';

void main() {
  final l10n = lookupAppLocalizations(const Locale('es'));
  const other = '0193f1c2-0000-7000-8000-0000000000b2';

  Map<String, Object?> tenant(String id, String name) => {
    'id': id,
    'slug': name.toLowerCase(),
    'name': name,
    'kind': TenantKind.organization.wireCode,
    'status': TenantLifecycle.active.wireCode,
    'joinedAt': '2026-12-01T00:00:00.000Z',
  };

  Future<void> pump(WidgetTester tester, FlowHarness harness) async {
    final router = GoRouter(
      initialLocation: '/tenants',
      routes: [
        GoRoute(path: '/', builder: (context, state) => const Text('home')),
        GoRoute(
          path: '/tenants',
          builder: (context, state) =>
              TenantsPage(connection: harness.connection),
        ),
      ],
    );
    addTearDown(router.dispose);
    await tester.pumpWidget(TestApp().wrapRouter(router));
    await tester.pumpAndSettle();
  }

  testWidgets('marks the current company and switches to another', (
    tester,
  ) async {
    final transport = ScriptedTransport()
      ..json(200, {
        'items': [
          tenant(FlowHarness.homeTenant, 'Acme'),
          tenant(other, 'Globex'),
        ],
        'nextCursor': null,
      });
    final harness = FlowHarness(transport: transport);
    addTearDown(harness.dispose);
    await harness.signIn();
    await pump(tester, harness);

    expect(find.text(l10n.tenantsCurrent), findsOneWidget);
    expect(
      find.byKey(const ValueKey('tenant-switch-${FlowHarness.homeTenant}')),
      findsNothing,
    );
    harness.acceptSwitchTo(other);
    await tester.tap(find.byKey(const ValueKey('tenant-switch-$other')));
    await tester.pumpAndSettle();

    expect(find.text('home'), findsOneWidget);
    expect(harness.repo.lastSwitchTenant?.tenantId, other);
    expect(harness.connection.access.value?.tenantId, other);
  });

  testWidgets('accepts an invitation code and shows a refused one', (
    tester,
  ) async {
    final page = {
      'items': [tenant(FlowHarness.homeTenant, 'Acme')],
      'nextCursor': null,
    };
    final transport = ScriptedTransport()
      ..json(200, page)
      ..problem(
        ProblemFixtures.withCode(
          IdentityErrorCode.invitationInvalid.code,
          status: 400,
        ),
      )
      ..empty(204)
      ..json(200, {
        'items': [
          tenant(FlowHarness.homeTenant, 'Acme'),
          tenant(other, 'Globex'),
        ],
        'nextCursor': null,
      });
    final harness = FlowHarness(transport: transport);
    addTearDown(harness.dispose);
    await harness.signIn();
    await pump(tester, harness);
    final code = find.byKey(const ValueKey('tenants-invitation-code'));
    final accept = find.byKey(const ValueKey('tenants-invitation-accept'));

    await tester.enterText(code, 'WRONG');
    await tester.tap(accept);
    await tester.pumpAndSettle();
    final refusedShown = find
        .byKey(const ValueKey('tenants-error'))
        .evaluate()
        .isNotEmpty;
    await tester.enterText(code, 'INVITE-CODE');
    await tester.tap(accept);
    await tester.pumpAndSettle();

    expect(refusedShown, isTrue);
    expect(find.text('Globex'), findsOneWidget);
    expect(find.byKey(const ValueKey('tenants-error')), findsNothing);
  });
}
