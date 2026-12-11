import 'package:contracts/contracts.dart' show ApiErrorException;
import 'package:flutter_test/flutter_test.dart';
import 'package:mf_backoffice/src/screens/company_console_controller.dart';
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
  });
}
