import 'package:contracts/contracts.dart' hide SagaStatus;
import 'package:flutter_test/flutter_test.dart';
import 'package:i18n/i18n.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mf_backoffice/src/data/fake_backoffice_repository.dart';
import 'package:mf_backoffice/src/data/fake_company_console_repository.dart';
import 'package:mf_backoffice/src/l10n/generated/backoffice_localizations.dart';
import 'package:mf_backoffice/src/screens/tenant_detail_screen.dart';
import 'package:mf_backoffice/src/shared/enums/backoffice_enums.dart';
import 'package:shell_core/shell_core.dart';
import 'package:test_utils/test_utils.dart';
import 'package:ui/ui.dart';

import '../utils/backoffice_harness.dart';
import '../utils/gated_backoffice_repository.dart';

final _es = lookupBackofficeLocalizations(const Locale('es'));
final _shared = lookupAppLocalizations(const Locale('es'));

void main() {
  late BackofficeHarness harness;
  late DemoBehavior behavior;
  late FakeBackofficeRepository repo;
  late GatedBackofficeRepository gated;

  setUp(() {
    harness = BackofficeHarness();
    behavior = DemoBehavior(clock: harness.clock.now);
    repo = FakeBackofficeRepository(behavior: behavior);
    gated = GatedBackofficeRepository(repo);
  });

  group(TenantDetailScreen, () {
    testWidgets('shows the plan, region, shard group, users and audit', (
      tester,
    ) async {
      await harness.pump(
        tester,
        location: '/backoffice/tenants/t-001',
        repository: repo,
      );

      expect(find.text(_es.tenantPlanLine('Enterprise')), findsOneWidget);
      expect(find.text(_es.tenantRegionLine('Europa oeste')), findsOneWidget);
      expect(
        find.text(_es.tenantShardGroupLine('shards-eu-1')),
        findsOneWidget,
      );
      expect(find.text(_es.tenantUsersLine(240)), findsOneWidget);
      expect(find.textContaining('tenant.plan_changed'), findsOneWidget);
      expect(find.text('Starter a Enterprise'), findsOneWidget);
      expect(find.text(_es.companyConsoleTitle), findsOneWidget);
      expect(
        find.text(
          _es.consolePlacementLine(
            'identity',
            'eu-west-1',
            'active',
            'identity-0',
          ),
        ),
        findsOneWidget,
      );
    });

    testWidgets('an operator suspends the company with a reason', (
      tester,
    ) async {
      final console = FakeCompanyConsoleRepository(behavior: behavior);
      await harness.pump(
        tester,
        location: '/backoffice/tenants/t-001',
        repository: repo,
        consoleRepository: console,
      );

      await tester.ensureVisible(find.byKey(const Key('company-suspend')));
      await tester.tap(find.byKey(const Key('company-suspend')));
      await tester.pumpAndSettle();
      expect(find.text(_es.companySuspend), findsNWidgets(2));
      await tester.enterText(
        find.byKey(const Key('reason-field')),
        'Unpaid invoices',
      );
      await tester.pump();
      await tester.tap(find.byKey(const Key('reason-confirm')));
      await tester.pumpAndSettle();

      expect(find.text(_es.companyStatusChanged), findsOneWidget);
      expect(find.text(_es.tenantStatusSuspended), findsOneWidget);
      expect(find.byKey(const Key('company-reactivate')), findsOneWidget);
    });

    testWidgets('a super admin moves the company to another shard group', (
      tester,
    ) async {
      final console = FakeCompanyConsoleRepository(behavior: behavior);
      await harness.pump(
        tester,
        location: '/backoffice/tenants/t-001',
        repository: repo,
        consoleRepository: console,
      );

      await tester.ensureVisible(find.byKey(const Key('company-move')));
      await tester.tap(find.byKey(const Key('company-move')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('move-target')));
      await tester.pumpAndSettle();
      await tester.tap(
        find.text(_es.companyMoveTargetOption('sa-group-1', 'sa-east-1')).last,
      );
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byKey(const Key('reason-field')),
        'Data residency',
      );
      await tester.pump();
      await tester.tap(find.byKey(const Key('move-confirm')));
      await tester.pumpAndSettle();

      expect(find.text(_es.companyMoveStarted), findsOneWidget);
      final after = await console.console('t-001');
      expect(after.sagas!.expand((s) => s.sagas).single.type, 'tenant-move');
    });

    testWidgets('a super admin closes a suspended company for good', (
      tester,
    ) async {
      final console = FakeCompanyConsoleRepository(behavior: behavior);
      await harness.pump(
        tester,
        location: '/backoffice/tenants/t-003',
        repository: repo,
        consoleRepository: console,
      );

      await tester.ensureVisible(find.byKey(const Key('company-close')));
      await tester.tap(find.byKey(const Key('company-close')));
      await tester.pumpAndSettle();
      expect(find.text(_es.companyCloseHelp), findsOneWidget);
      await tester.enterText(
        find.byKey(const Key('reason-field')),
        'Contract ended',
      );
      await tester.pump();
      await tester.tap(find.byKey(const Key('reason-confirm')));
      await tester.pumpAndSettle();

      expect(find.text(_es.companyCloseStarted), findsOneWidget);
      expect(find.byKey(const Key('company-close')), findsNothing);
      final after = await console.console('t-003');
      expect(after.company?.status, TenantStatus.deleting);
      expect(after.sagas!.expand((s) => s.sagas).single.type, 'delete-tenant');
    });

    testWidgets('an active company offers no closing', (tester) async {
      await harness.pump(
        tester,
        location: '/backoffice/tenants/t-001',
        repository: repo,
        consoleRepository: FakeCompanyConsoleRepository(behavior: behavior),
      );

      expect(find.byKey(const Key('company-move')), findsOneWidget);
      expect(find.byKey(const Key('company-close')), findsNothing);
    });

    testWidgets('support sees the status change and not the move', (
      tester,
    ) async {
      await harness.pump(
        tester,
        session: harness.platformUser({PlatformRole.support}),
        location: '/backoffice/tenants/t-001',
        repository: repo,
      );

      expect(find.byKey(const Key('company-suspend')), findsOneWidget);
      expect(find.byKey(const Key('company-move')), findsNothing);
    });

    testWidgets('read-only sessions see no status change', (tester) async {
      await harness.pump(
        tester,
        session: harness.platformUser({PlatformRole.readOnly}),
        location: '/backoffice/tenants/t-001',
        repository: repo,
      );

      expect(find.text(_es.tenantPlanLine('Enterprise')), findsOneWidget);
      expect(find.byKey(const Key('company-suspend')), findsNothing);
      expect(find.byKey(const Key('company-move')), findsNothing);
    });

    testWidgets('going from one tenant to another shows the new one', (
      tester,
    ) async {
      final mounted = await harness.pump(
        tester,
        location: '/backoffice/tenants/t-001',
        repository: repo,
      );

      mounted.router.go('/backoffice/tenants/t-002');
      await tester.pumpAndSettle();

      expect(find.text(_es.tenantPlanLine('Starter')), findsOneWidget);
      expect(find.text(_es.tenantPlanLine('Enterprise')), findsNothing);
    });

    testWidgets('an unknown tenant shows the not found state', (tester) async {
      await harness.pump(
        tester,
        location: '/backoffice/tenants/t-999',
        repository: repo,
      );

      expect(find.text(_es.notFound), findsOneWidget);
    });

    testWidgets('shows the loading view while the tenant loads', (
      tester,
    ) async {
      final gate = gated.holdNext(BackofficeOperation.tenant);
      await harness.pump(
        tester,
        location: '/backoffice/tenants/t-001',
        repository: gated,
        settle: false,
      );

      expect(find.byType(LoadingView), findsOneWidget);

      gate.complete();
      await tester.pumpAndSettle();
      expect(find.text(_es.tenantPlanLine('Enterprise')), findsOneWidget);
    });

    testWidgets('an API error offers a retry that loads the tenant', (
      tester,
    ) async {
      behavior.failNext(
        ApiErrorException(ProblemFixtures.unavailable()),
        operation: BackofficeOperation.tenant,
      );
      await harness.pump(
        tester,
        location: '/backoffice/tenants/t-001',
        repository: repo,
      );

      expect(
        find.text(_shared.errorCodeLine('PLATFORM.INTERNAL.UNEXPECTED')),
        findsOneWidget,
      );

      await tester.tap(find.text(_shared.actionRetry));
      await tester.pumpAndSettle();
      expect(find.text(_es.tenantPlanLine('Enterprise')), findsOneWidget);
    });

    for (final (size, textScale) in [
      (const Size(320, 800), null),
      (const Size(1280, 1600), null),
      (const Size(320, 800), 2.0),
    ]) {
      testWidgets(
        'is accessible and fits at $size with text scale $textScale',
        (tester) async {
          await harness.pump(
            tester,
            location: '/backoffice/tenants/t-001',
            repository: repo,
            size: size,
            textScale: textScale,
          );

          expect(tester.takeException(), isNull);
          await expectAccessible(tester);
        },
      );
    }
  });
}
