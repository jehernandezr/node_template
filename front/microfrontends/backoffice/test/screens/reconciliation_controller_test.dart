import 'package:contracts/contracts.dart' show ApiErrorException;

import 'package:flutter_test/flutter_test.dart';
import 'package:mf_backoffice/src/data/fake_reconciliation_repository.dart';
import 'package:mf_backoffice/src/screens/reconciliation_controller.dart';
import 'package:mf_backoffice/src/shared/enums/backoffice_enums.dart';
import 'package:shell_core/shell_core.dart';
import 'package:test_utils/test_utils.dart';
import 'package:ui/ui.dart';

void main() {
  late DemoBehavior behavior;
  late FakeReconciliationRepository fake;

  setUp(() {
    behavior = DemoBehavior(clock: FakeClock().now);
    fake = FakeReconciliationRepository(behavior: behavior);
  });

  group(ReconciliationController, () {
    test('loads the open exceptions of every service', () async {
      final controller = ReconciliationController(fake);
      addTearDown(controller.dispose);

      await controller.start();

      final billing = controller.services.valueOrNull?.single;
      expect(billing?.service, 'billing');
      expect(billing?.exceptions, hasLength(2));
    });

    test('an assignment shows its owner after the reload', () async {
      final controller = ReconciliationController(fake);
      addTearDown(controller.dispose);
      await controller.start();

      final result = await controller.assign('billing', 'exc-1', 'ana');

      expect(
        result,
        isA<ActionSucceeded<bool>>().having((r) => r.value, 'value', isTrue),
      );
      expect(
        controller.services.valueOrNull?.single.exceptions.first.ownerId,
        'ana',
      );
    });

    test('a resolved exception leaves the list', () async {
      final controller = ReconciliationController(fake);
      addTearDown(controller.dispose);
      await controller.start();

      await controller.resolve('billing', 'exc-2', 'Bank fee.');

      expect(
        controller.services.valueOrNull?.single.exceptions.map(
          (e) => e.exceptionId,
        ),
        ['exc-1'],
      );
    });

    test('a failed resolution keeps the list', () async {
      final controller = ReconciliationController(fake);
      addTearDown(controller.dispose);
      await controller.start();
      behavior.failNext(
        ApiErrorException(ProblemFixtures.unavailable()),
        operation: BackofficeOperation.resolveReconciliationException,
      );

      final result = await controller.resolve('billing', 'exc-1', 'Fee.');

      expect(result, isA<ActionFailed<bool>>());
      expect(controller.services.valueOrNull?.single.exceptions, hasLength(2));
    });
  });
}
