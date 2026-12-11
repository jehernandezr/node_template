import 'package:contracts/contracts.dart' as api;
import 'package:flutter_test/flutter_test.dart';
import 'package:mf_backoffice/src/data/company_console_mapper.dart';
import 'package:mf_backoffice/src/shared/enums/backoffice_enums.dart';

import '../utils/company_console_json.dart';

void main() {
  group(CompanyConsoleMapper, () {
    test('maps placements, sagas and billing of every service', () {
      final console = CompanyConsoleMapper.console(
        api.CompanyConsole.fromJson(consoleJson()),
      );

      final identity = console.placements!.first;
      expect(identity.region, 'sa-east-1');
      expect(identity.status, 'active');
      expect(identity.shards, ['identity-0@db-a', 'identity-1']);
      expect(console.placements!.last.available, isFalse);
      final saga = console.sagas!.single.sagas.single;
      expect(saga.id, consoleSagaId);
      expect(saga.status, SagaStatus.requiresIntervention);
      expect(saga.direction, SagaDirection.forward);
      expect(saga.lastErrorCode, 'IDENTITY.TENANT_MOVE.COPY_FAILED');
      expect(console.billing!.planName, 'Pro');
      expect(console.billing!.subscriptionStatus, 'past_due');
      expect(console.billing!.openInvoices, 1);
    });

    test('keeps null the panels the API left out', () {
      final console = CompanyConsoleMapper.console(
        api.CompanyConsole.fromJson({
          'tenantId': consoleTenantId,
          'placements': null,
          'sagas': null,
          'billing': null,
        }),
      );

      expect(console.placements, isNull);
      expect(console.sagas, isNull);
      expect(console.billing, isNull);
    });

    test('maps a compensating saga with every known status', () {
      for (final status in api.TenantSagaStatus.values) {
        final saga = CompanyConsoleMapper.saga(
          api.TenantSaga.fromJson(
            consoleSaga(status: status.wireCode, direction: 'compensate'),
          ),
        );
        expect(saga.status, isNotNull, reason: status.wireCode);
        expect(saga.direction, SagaDirection.compensation);
      }
    });

    test('billing without a subscription has no plan', () {
      final billing = CompanyConsoleMapper.billing(
        api.CompanyBilling.fromJson({'available': true, 'summary': null}),
      );

      expect(billing.planName, isNull);
      expect(billing.subscriptionStatus, isNull);
      expect(billing.openInvoices, 0);
    });
  });
}
