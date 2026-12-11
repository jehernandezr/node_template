import 'package:contracts/contracts.dart' show ApiErrorException;
import 'package:flutter_test/flutter_test.dart';
import 'package:i18n/i18n.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mf_backoffice/src/l10n/generated/backoffice_localizations.dart';
import 'package:mf_backoffice/src/screens/company_console_section.dart';
import 'package:mf_backoffice/src/shared/enums/backoffice_enums.dart';
import 'package:mf_backoffice/src/shared/types/backoffice_types.dart';
import 'package:test_utils/test_utils.dart';

import '../utils/fixed_company_console_repository.dart';

final _es = lookupBackofficeLocalizations(const Locale('es'));
final _shared = lookupAppLocalizations(const Locale('es'));

final _full = CompanyConsole(
  tenantId: 't-001',
  placements: const [
    ServicePlacement(
      service: 'identity',
      available: true,
      region: 'sa-east-1',
      status: 'active',
      shards: ['identity-0@db-a'],
    ),
    ServicePlacement(service: 'billing', available: true),
    ServicePlacement(service: 'tasks', available: false),
  ],
  sagas: [
    ServiceSagas(
      service: 'identity',
      available: true,
      sagas: [
        CompanySaga(
          id: 's-1',
          type: 'tenant-move',
          status: SagaStatus.requiresIntervention,
          direction: SagaDirection.forward,
          currentStep: 2,
          attempts: 3,
          lastErrorCode: 'IDENTITY.TENANT_MOVE.COPY_FAILED',
          updatedAt: DateTime.utc(2026, 12),
        ),
        CompanySaga(
          id: 's-2',
          type: 'tenant-erase',
          status: null,
          direction: null,
          currentStep: 0,
          attempts: 1,
          updatedAt: DateTime.utc(2026, 12),
        ),
      ],
    ),
    const ServiceSagas(service: 'reports', available: false),
  ],
  billing: const CompanyBillingPanel(
    available: true,
    planName: 'Pro',
    subscriptionStatus: 'past_due',
    openInvoices: 2,
  ),
);

void main() {
  Future<void> pumpSection(
    WidgetTester tester,
    FixedCompanyConsoleRepository repository, {
    Size size = const Size(1280, 1600),
  }) async {
    tester.view.physicalSize = size;
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      TestApp(delegates: const [BackofficeLocalizations.delegate]).wrap(
        Scaffold(
          body: SingleChildScrollView(
            child: CompanyConsoleSection(
              repository: repository,
              tenantId: 't-001',
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

  group(CompanyConsoleSection, () {
    testWidgets('shows placements, sagas and billing of every service', (
      tester,
    ) async {
      await pumpSection(tester, FixedCompanyConsoleRepository(_full));

      expect(find.text(_es.companyConsoleTitle), findsOneWidget);
      expect(
        find.text(
          _es.consolePlacementLine(
            'identity',
            'sa-east-1',
            'active',
            'identity-0@db-a',
          ),
        ),
        findsOneWidget,
      );
      expect(find.text(_es.consoleNoPlacement('billing')), findsOneWidget);
      expect(find.text(_es.consoleServiceUnavailable('tasks')), findsOneWidget);
      expect(
        find.text(_es.consoleSagaLine('identity', 'tenant-move', 2, 3)),
        findsOneWidget,
      );
      expect(find.text(_es.sagaStatusRequiresIntervention), findsOneWidget);
      expect(find.text(_es.consoleUnknownStatus), findsOneWidget);
      expect(
        find.text(_es.consoleSagaError('IDENTITY.TENANT_MOVE.COPY_FAILED')),
        findsOneWidget,
      );
      expect(
        find.text(_es.consoleServiceUnavailable('reports')),
        findsOneWidget,
      );
      expect(
        find.text(_es.consoleBillingLine('Pro', 'past_due', 2)),
        findsOneWidget,
      );
    });

    testWidgets('hides the panels the role cannot see', (tester) async {
      await pumpSection(
        tester,
        FixedCompanyConsoleRepository(
          const CompanyConsole(
            tenantId: 't-001',
            billing: CompanyBillingPanel(available: true),
          ),
        ),
      );

      expect(find.text(_es.consolePlacementsTitle), findsNothing);
      expect(find.text(_es.consoleSagasTitle), findsNothing);
      expect(find.text(_es.consoleNoSubscription), findsOneWidget);
    });

    testWidgets('no sagas and silent billing have their own lines', (
      tester,
    ) async {
      await pumpSection(
        tester,
        FixedCompanyConsoleRepository(
          const CompanyConsole(
            tenantId: 't-001',
            sagas: [ServiceSagas(service: 'identity', available: true)],
            billing: CompanyBillingPanel(available: false),
          ),
        ),
      );

      expect(find.text(_es.consoleNoSagas), findsOneWidget);
      expect(find.text(_es.consoleBillingUnavailable), findsOneWidget);
    });

    testWidgets('an API error offers a retry that loads the console', (
      tester,
    ) async {
      final repository = FixedCompanyConsoleRepository(
        _full,
        error: ApiErrorException(ProblemFixtures.unavailable()),
      );
      await pumpSection(tester, repository);

      expect(find.text(_shared.actionRetry), findsOneWidget);

      repository.error = null;
      await tester.tap(find.text(_shared.actionRetry));
      await tester.pumpAndSettle();
      expect(find.text(_es.consolePlacementsTitle), findsOneWidget);
    });

    testWidgets('is accessible and fits on a phone', (tester) async {
      await pumpSection(
        tester,
        FixedCompanyConsoleRepository(_full),
        size: const Size(320, 1600),
      );

      expect(tester.takeException(), isNull);
      await expectAccessible(tester);
    });
  });
}
