import 'package:contracts/contracts.dart' show ApiErrorException;
import 'package:flutter_test/flutter_test.dart';
import 'package:i18n/i18n.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mf_backoffice/src/data/company_console_repository.dart';
import 'package:mf_backoffice/src/data/fake_company_console_repository.dart';
import 'package:mf_backoffice/src/l10n/generated/backoffice_localizations.dart';
import 'package:mf_backoffice/src/screens/tenants_screen.dart';
import 'package:mf_backoffice/src/shared/constants/backoffice_paths.dart';
import 'package:mf_backoffice/src/shared/enums/backoffice_enums.dart';
import 'package:mf_backoffice/src/shared/types/backoffice_types.dart';
import 'package:shell_core/shell_core.dart';
import 'package:test_utils/test_utils.dart';
import 'package:ui/ui.dart';

import '../utils/backoffice_harness.dart';
import '../utils/gated_company_console_repository.dart';

final _es = lookupBackofficeLocalizations(const Locale('es'));
final _shared = lookupAppLocalizations(const Locale('es'));

void main() {
  late BackofficeHarness harness;
  late DemoBehavior behavior;
  late FakeCompanyConsoleRepository repo;
  late GatedCompanyConsoleRepository gated;

  setUp(() {
    harness = BackofficeHarness();
    behavior = DemoBehavior(clock: harness.clock.now);
    repo = FakeCompanyConsoleRepository(behavior: behavior, pageSize: 3);
    gated = GatedCompanyConsoleRepository(repo);
  });

  group(TenantsScreen, () {
    testWidgets('searching by name keeps only the matching tenant', (
      tester,
    ) async {
      await harness.pump(
        tester,
        location: BackofficePaths.tenants,
        consoleRepository: repo,
      );
      await tester.enterText(find.byKey(const Key('tenant-search')), 'acme');
      await tester.pumpAndSettle();

      expect(find.text('Acme Logística'), findsOneWidget);
      expect(find.text('Panadería Luna'), findsNothing);
    });

    testWidgets('status filter keeps only the suspended tenant', (
      tester,
    ) async {
      await harness.pump(
        tester,
        location: BackofficePaths.tenants,
        consoleRepository: repo,
      );
      await tester.tap(find.byKey(const Key('tenant-status-filter')));
      await tester.pumpAndSettle();
      await tester.tap(find.text(_es.tenantStatusSuspended).last);
      await tester.pumpAndSettle();

      expect(find.text('Clínica Norte'), findsOneWidget);
      expect(find.text('Acme Logística'), findsNothing);
      expect(find.text('Panadería Luna'), findsNothing);
    });

    testWidgets('load more shows the next page and hides on the last one', (
      tester,
    ) async {
      await harness.pump(
        tester,
        location: BackofficePaths.tenants,
        consoleRepository: repo,
      );
      expect(find.text('Panadería Luna'), findsNothing);

      await tester.ensureVisible(find.byKey(const Key('tenant-list-more')));
      await tester.tap(find.byKey(const Key('tenant-list-more')));
      await tester.pumpAndSettle();

      expect(find.text('Panadería Luna'), findsOneWidget);
      expect(find.text('Textiles Andes'), findsOneWidget);
      expect(find.byKey(const Key('tenant-list-more')), findsNothing);
    });

    testWidgets(
      'warns that the list may be incomplete when a shard is missing',
      (tester) async {
        await harness.pump(
          tester,
          location: BackofficePaths.tenants,
          consoleRepository: _PartialCompanies(),
        );

        expect(find.text(_es.tenantsPartial), findsOneWidget);
        expect(find.text('Acme Logística'), findsOneWidget);
      },
    );

    testWidgets('a search without matches shows the empty state', (
      tester,
    ) async {
      await harness.pump(
        tester,
        location: BackofficePaths.tenants,
        consoleRepository: repo,
      );
      await tester.enterText(find.byKey(const Key('tenant-search')), 'zzz');
      await tester.pumpAndSettle();

      expect(find.text(_es.tenantsEmpty), findsOneWidget);
    });

    testWidgets('tapping a tenant opens its detail', (tester) async {
      final mounted = await harness.pump(
        tester,
        location: BackofficePaths.tenants,
        consoleRepository: repo,
      );
      await tester.tap(find.text('Clínica Norte'));
      await tester.pumpAndSettle();

      expect(mounted.location.path, '/backoffice/tenants/t-003');
      expect(
        find.widgetWithText(AppBar, _es.tenantDetailTitle),
        findsOneWidget,
      );
      expect(find.text('Factura vencida'), findsOneWidget);
    });

    testWidgets('shows the loading view while the list loads', (tester) async {
      final gate = gated.holdNextList();
      await harness.pump(
        tester,
        location: BackofficePaths.tenants,
        consoleRepository: gated,
        settle: false,
      );

      expect(find.byType(LoadingView), findsOneWidget);

      gate.complete();
      await tester.pumpAndSettle();
      expect(find.text('Acme Logística'), findsOneWidget);
    });

    testWidgets('an API error offers a retry that loads the list', (
      tester,
    ) async {
      behavior.failNext(
        ApiErrorException(ProblemFixtures.unavailable()),
        operation: BackofficeOperation.listCompanies,
      );
      await harness.pump(
        tester,
        location: BackofficePaths.tenants,
        consoleRepository: repo,
      );

      expect(
        find.text(_shared.errorCodeLine('PLATFORM.INTERNAL.UNEXPECTED')),
        findsOneWidget,
      );
      expect(find.text(_shared.errorTraceIdLine('trace-123')), findsOneWidget);

      await tester.tap(find.text(_shared.actionRetry));
      await tester.pumpAndSettle();
      expect(find.text('Acme Logística'), findsOneWidget);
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
            location: BackofficePaths.tenants,
            consoleRepository: repo,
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

final class _PartialCompanies implements CompanyConsoleRepository {
  @override
  Future<CompanyConsole> console(String tenantId) => throw UnimplementedError();

  @override
  Future<List<CompanyMoveTarget>> moveTargets(String tenantId) =>
      throw UnimplementedError();

  @override
  Future<String> close(String tenantId, {required String reason}) =>
      throw UnimplementedError();

  @override
  Future<String> move(
    String tenantId,
    String targetGroup, {
    required String reason,
  }) => throw UnimplementedError();

  @override
  Future<TenantStatus> changeStatus(
    String tenantId,
    CompanyStatusChange change, {
    required String reason,
  }) => throw UnimplementedError();

  @override
  Future<SagaStatus?> interveneSaga(
    String tenantId,
    String sagaId,
    SagaManualAction action, {
    required String reason,
  }) => throw UnimplementedError();

  @override
  void dispose() {}

  @override
  Future<CompanyPage> companies({
    String query = '',
    TenantStatus? status,
    String? after,
  }) async => CompanyPage(
    items: [
      CompanySummary(
        id: 't-001',
        slug: 'acme-logistica',
        name: 'Acme Logística',
        region: 'eu-west-1',
        status: TenantStatus.active,
        createdAt: DateTime.utc(2025, 3, 4),
      ),
    ],
    nextCursor: null,
    partial: true,
  );
}
