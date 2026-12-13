import 'package:contracts/contracts.dart' show ApiErrorException;
import 'package:flutter_test/flutter_test.dart';
import 'package:mf_backoffice/src/screens/company_console_controller.dart';
import 'package:mf_backoffice/src/shared/enums/backoffice_enums.dart';
import 'package:mf_backoffice/src/shared/types/backoffice_types.dart';
import 'package:test_utils/test_utils.dart';
import 'package:ui/ui.dart';

import '../utils/fixed_company_console_repository.dart';

void main() {
  group(CompanyConsoleController, () {
    test('loads the console of its tenant', () async {
      final repository = FixedCompanyConsoleRepository(
        const CompanyConsole(tenantId: 't-001'),
      );
      final controller = CompanyConsoleController(
        repository,
        tenantId: 't-001',
      );
      addTearDown(controller.dispose);
      var notified = 0;
      controller.addListener(() => notified++);

      await controller.start();

      expect(repository.requested, ['t-001']);
      expect(controller.console, isA<AsyncData<CompanyConsole>>());
      expect(notified, greaterThan(0));
    });

    test('an API error is kept and a retry loads the console', () async {
      final repository = FixedCompanyConsoleRepository(
        const CompanyConsole(tenantId: 't-001'),
        error: ApiErrorException(ProblemFixtures.unavailable()),
      );
      final controller = CompanyConsoleController(
        repository,
        tenantId: 't-001',
      );
      addTearDown(controller.dispose);

      await controller.start();
      expect(controller.console, isA<AsyncError<CompanyConsole>>());

      repository.error = null;
      await controller.start();
      expect(controller.console, isA<AsyncData<CompanyConsole>>());
    });

    test(
      'an intervention reaches the repository and reloads the console',
      () async {
        final repository = FixedCompanyConsoleRepository(
          const CompanyConsole(tenantId: 't-001'),
        );
        final controller = CompanyConsoleController(
          repository,
          tenantId: 't-001',
        );
        addTearDown(controller.dispose);
        await controller.start();

        final result = await controller.intervene(
          's-1',
          SagaManualAction.retryStep,
          'Dependency is back',
        );

        expect(result, isA<ActionSucceeded<SagaStatus?>>());
        expect(repository.interventions, [
          ('t-001', 's-1', SagaManualAction.retryStep, 'Dependency is back'),
        ]);
        expect(repository.requested, ['t-001', 't-001']);
        expect(controller.isBusy, isFalse);
      },
    );

    test('a refused intervention keeps the console as it was', () async {
      final repository = FixedCompanyConsoleRepository(
        const CompanyConsole(tenantId: 't-001'),
      );
      final controller = CompanyConsoleController(
        repository,
        tenantId: 't-001',
      );
      addTearDown(controller.dispose);
      await controller.start();
      repository.error = ApiErrorException(ProblemFixtures.unavailable());

      final result = await controller.intervene(
        's-1',
        SagaManualAction.markResolved,
        'Settled outside',
      );

      expect(result, isA<ActionFailed<SagaStatus?>>());
      expect(repository.requested, ['t-001']);
      expect(controller.console, isA<AsyncData<CompanyConsole>>());
    });
  });
}
