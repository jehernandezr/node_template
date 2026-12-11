import 'dart:async';

import 'package:contracts/contracts.dart' show ApiErrorException;
import 'package:flutter_test/flutter_test.dart';
import 'package:mf_backoffice/src/data/fake_company_console_repository.dart';
import 'package:mf_backoffice/src/screens/tenants_controller.dart';
import 'package:mf_backoffice/src/shared/enums/backoffice_enums.dart';
import 'package:mf_backoffice/src/shared/types/backoffice_types.dart';
import 'package:shell_core/shell_core.dart';
import 'package:test_utils/test_utils.dart';
import 'package:ui/ui.dart';

import '../utils/gated_company_console_repository.dart';

List<String> _slugs(AsyncValue<CompanyPage> value) => [
  for (final company in value.valueOrNull?.items ?? const <CompanySummary>[])
    company.slug,
];

void main() {
  late DemoBehavior behavior;
  late FakeCompanyConsoleRepository fake;

  setUp(() {
    behavior = DemoBehavior(clock: FakeClock().now);
    fake = FakeCompanyConsoleRepository(behavior: behavior, pageSize: 2);
  });

  group(TenantsController, () {
    test('loads the first page ordered by slug', () async {
      final controller = TenantsController(fake);
      addTearDown(controller.dispose);

      await controller.start();

      expect(_slugs(controller.companies), ['acme-logistica', 'clinica-norte']);
      expect(controller.companies.valueOrNull?.nextCursor, 'clinica-norte');
    });

    test('load more appends the next pages until the last one', () async {
      final controller = TenantsController(fake);
      addTearDown(controller.dispose);
      await controller.start();

      await controller.loadMore();
      await controller.loadMore();
      await controller.loadMore();

      expect(_slugs(controller.companies), [
        'acme-logistica',
        'clinica-norte',
        'fintech-rio',
        'panaderia-luna',
        'textiles-andes',
      ]);
      expect(controller.companies.valueOrNull?.nextCursor, isNull);
    });

    test('search keeps only the companies whose name or slug match', () async {
      final controller = TenantsController(fake);
      addTearDown(controller.dispose);

      await controller.search('Luna');

      expect(_slugs(controller.companies), ['panaderia-luna']);
      expect(controller.query, 'Luna');
    });

    test('status filter keeps the companies with that status', () async {
      final controller = TenantsController(fake);
      addTearDown(controller.dispose);

      await controller.filterByStatus(TenantStatus.suspended);

      expect(_slugs(controller.companies), ['clinica-norte']);
      expect(controller.status, TenantStatus.suspended);
    });

    test('an answer to an older search does not replace a newer one', () async {
      final gated = GatedCompanyConsoleRepository(fake);
      final gate = gated.holdNextList();
      final controller = TenantsController(gated);
      addTearDown(controller.dispose);

      unawaited(controller.search('a'));
      await controller.search('acme');
      gate.complete();
      await pumpEventQueue();

      expect(_slugs(controller.companies), ['acme-logistica']);
    });

    test('a search started while a page loads drops that page', () async {
      final gated = GatedCompanyConsoleRepository(fake);
      final controller = TenantsController(gated);
      addTearDown(controller.dispose);
      await controller.start();

      final gate = gated.holdNextList();
      final more = controller.loadMore();
      await controller.search('fintech');
      gate.complete();
      await more;

      expect(_slugs(controller.companies), ['fintech-rio']);
      expect(controller.loadingMore, isFalse);
    });

    test('a failed page keeps the loaded ones and can be retried', () async {
      final controller = TenantsController(fake);
      addTearDown(controller.dispose);
      await controller.start();
      behavior.failNext(
        ApiErrorException(ProblemFixtures.unavailable()),
        operation: BackofficeOperation.listCompanies,
      );

      await controller.loadMore();
      expect(controller.loadMoreFailed, isTrue);
      expect(_slugs(controller.companies), hasLength(2));

      await controller.loadMore();
      expect(controller.loadMoreFailed, isFalse);
      expect(_slugs(controller.companies), hasLength(4));
    });

    test('a failed load reports the error and start recovers', () async {
      behavior.failNext(
        ApiErrorException(ProblemFixtures.unavailable()),
        operation: BackofficeOperation.listCompanies,
      );
      final controller = TenantsController(fake);
      addTearDown(controller.dispose);

      await controller.start();
      expect(controller.companies, isA<AsyncError<CompanyPage>>());

      await controller.start();
      expect(_slugs(controller.companies), hasLength(2));
    });
  });
}
