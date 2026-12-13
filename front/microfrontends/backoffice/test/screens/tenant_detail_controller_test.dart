import 'dart:async';

import 'package:contracts/contracts.dart' hide SagaStatus;
import 'package:flutter_test/flutter_test.dart';
import 'package:mf_backoffice/src/data/fake_backoffice_repository.dart';
import 'package:mf_backoffice/src/data/fake_company_console_repository.dart';
import 'package:mf_backoffice/src/screens/tenant_detail_controller.dart';
import 'package:mf_backoffice/src/shared/enums/backoffice_enums.dart';
import 'package:mf_backoffice/src/shared/types/backoffice_types.dart';
import 'package:shell_core/shell_core.dart';
import 'package:test_utils/test_utils.dart';
import 'package:ui/ui.dart';

import '../utils/gated_backoffice_repository.dart';

void main() {
  late FakeClock clock;
  late DemoBehavior behavior;
  late FakeBackofficeRepository fake;
  late GatedBackofficeRepository gated;
  late FakeCompanyConsoleRepository console;

  setUp(() {
    clock = FakeClock();
    behavior = DemoBehavior(clock: clock.now);
    fake = FakeBackofficeRepository(behavior: behavior);
    gated = GatedBackofficeRepository(fake);
    console = FakeCompanyConsoleRepository(behavior: behavior);
  });

  group(TenantDetailController, () {
    test('loads the tenant and its audit in parallel', () async {
      final tenantGate = gated.holdNext(BackofficeOperation.tenant);
      final auditGate = gated.holdNext(BackofficeOperation.tenantAudit);
      final controller = TenantDetailController(
        gated,
        console,
        tenantId: 't-001',
      );
      addTearDown(controller.dispose);

      unawaited(controller.start());
      await pumpEventQueue();

      expect(gated.started, [
        BackofficeOperation.tenant,
        BackofficeOperation.tenantAudit,
      ]);

      tenantGate.complete();
      auditGate.complete();
      await pumpEventQueue();

      final detail = controller.detail;
      expect(detail, isA<AsyncData<TenantWithAudit>>());
      final loaded = (detail as AsyncData<TenantWithAudit>).value;
      expect(loaded.tenant?.id, 't-001');
      expect(loaded.audit, hasLength(2));
    });

    test('an unknown tenant loads with a null tenant', () async {
      final controller = TenantDetailController(
        fake,
        console,
        tenantId: 't-999',
      );
      addTearDown(controller.dispose);

      await controller.start();

      final detail = controller.detail;
      expect(detail, isA<AsyncData<TenantWithAudit>>());
      expect((detail as AsyncData<TenantWithAudit>).value.tenant, isNull);
    });

    test(
      'a failed audit load surfaces the API error, not a parallel wait error',
      () async {
        behavior.failNext(
          ApiErrorException(ProblemFixtures.unavailable()),
          operation: BackofficeOperation.tenantAudit,
        );
        final controller = TenantDetailController(
          fake,
          console,
          tenantId: 't-001',
        );
        addTearDown(controller.dispose);

        await controller.start();

        final detail = controller.detail;
        expect(detail, isA<AsyncError<TenantWithAudit>>());
        expect(
          (detail as AsyncError<TenantWithAudit>).error,
          isA<ApiErrorException>(),
        );

        await controller.start();
        expect(controller.detail, isA<AsyncData<TenantWithAudit>>());
      },
    );

    test('a status change shows the status the API returned', () async {
      final controller = TenantDetailController(
        fake,
        console,
        tenantId: 't-001',
      );
      addTearDown(controller.dispose);
      await controller.start();

      final result = await controller.changeStatus(
        CompanyStatusChange.suspend,
        'Unpaid invoices',
      );

      expect(result, isA<ActionSucceeded<TenantStatus>>());
      final detail = controller.detail as AsyncData<TenantWithAudit>;
      expect(detail.value.tenant?.status, TenantStatus.suspended);
      expect(detail.value.audit, hasLength(2));
      expect(controller.isBusy, isFalse);
    });

    test('lists the move targets and starts a move', () async {
      final controller = TenantDetailController(
        fake,
        console,
        tenantId: 't-001',
      );
      addTearDown(controller.dispose);
      await controller.start();

      final targets = await controller.moveTargets();
      final started = await controller.move('sa-group-1', 'Data residency');

      expect(
        (targets as ActionSucceeded<List<CompanyMoveTarget>>).value.map(
          (t) => t.group,
        ),
        ['sa-group-1', 'us-group-1'],
      );
      expect(started, isA<ActionSucceeded<String>>());
      expect(controller.isBusy, isFalse);
      final again = await controller.move('sa-group-1', 'Twice');
      expect(again, isA<ActionFailed<String>>());
    });

    test('a failed status change keeps the status on screen', () async {
      final controller = TenantDetailController(
        fake,
        console,
        tenantId: 't-001',
      );
      addTearDown(controller.dispose);
      await controller.start();
      behavior.failNext(
        ApiErrorException(ProblemFixtures.unavailable()),
        operation: BackofficeOperation.changeCompanyStatus,
      );

      final result = await controller.changeStatus(
        CompanyStatusChange.suspend,
        'Unpaid invoices',
      );

      expect(result, isA<ActionFailed<TenantStatus>>());
      final detail = controller.detail as AsyncData<TenantWithAudit>;
      expect(detail.value.tenant?.status, TenantStatus.active);
    });
  });
}
