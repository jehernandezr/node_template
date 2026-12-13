import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mf_backoffice/mf_backoffice.dart';
import 'package:mf_backoffice/src/data/fake_company_console_repository.dart';
import 'package:mf_backoffice/src/l10n/generated/backoffice_localizations.dart';
import 'package:mf_backoffice/src/screens/company_screen.dart';
import 'package:mf_backoffice/src/screens/tenants_screen.dart';
import 'package:shell_core/shell_core.dart';
import 'package:test_utils/test_utils.dart';

import '../utils/backoffice_harness.dart';

final _es = lookupBackofficeLocalizations(const Locale('es'));

void main() {
  late BackofficeHarness harness;
  late FakeCompanyConsoleRepository console;

  setUp(() {
    harness = BackofficeHarness();
    console = FakeCompanyConsoleRepository(
      behavior: DemoBehavior(clock: harness.clock.now),
    );
  });

  group(CompanyScreen, () {
    testWidgets('the live root lists the companies without the sections', (
      tester,
    ) async {
      await harness.pump(
        tester,
        manifest: backofficeLiveManifest,
        location: '/backoffice',
        consoleRepository: console,
      );

      expect(find.byType(TenantsScreen), findsOneWidget);
      expect(find.text('Acme Logística'), findsOneWidget);
      expect(find.byKey(const Key('backoffice-nav-sagas')), findsNothing);
    });

    testWidgets('a live company page shows the company and its console', (
      tester,
    ) async {
      await harness.pump(
        tester,
        manifest: backofficeLiveManifest,
        location: '/backoffice/tenants/t-001',
        consoleRepository: console,
      );

      expect(find.byType(CompanyScreen), findsOneWidget);
      expect(find.text('Acme Logística'), findsOneWidget);
      expect(
        find.text(_es.consoleCompanyLine('acme-logistica', 'eu-west-1')),
        findsOneWidget,
      );
      expect(find.text(_es.tenantStatusActive), findsOneWidget);
      expect(find.byKey(const Key('company-suspend')), findsOneWidget);
      expect(find.byKey(const Key('company-move')), findsOneWidget);
      expect(find.byKey(const Key('backoffice-nav-overview')), findsNothing);
    });

    testWidgets('finance sees the company without its actions', (tester) async {
      await harness.pump(
        tester,
        manifest: backofficeLiveManifest,
        session: harness.platformUser({PlatformRole.finance}),
        location: '/backoffice/tenants/t-001',
        consoleRepository: console,
      );

      expect(find.text('Acme Logística'), findsOneWidget);
      expect(find.byKey(const Key('company-suspend')), findsNothing);
      expect(find.byKey(const Key('company-move')), findsNothing);
    });

    testWidgets('is accessible', (tester) async {
      await harness.pump(
        tester,
        manifest: backofficeLiveManifest,
        location: '/backoffice/tenants/t-001',
        consoleRepository: console,
      );

      await expectAccessible(tester);
    });
  });
}
